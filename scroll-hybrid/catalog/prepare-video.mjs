// Mediabunny source and license: https://github.com/Vanilagy/mediabunny/tree/v1.66.7
import {
  ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat,
  Output, StreamTarget, WebMOutputFormat,
} from './vendor/mediabunny-1.66.7.mjs';

export const videoMimeTypes = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};
const memoryConversionLimit = 32 * 1024 * 1024;

export async function prepareVideo(file, contentType) {
  const original = {
    file: file.type === contentType ? file : new File([file], file.name, {type:contentType}),
  };
  const input = new Input({formats:ALL_FORMATS, source:new BlobSource(file)});
  let directory, name, writer, output, transferred = false;
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) return original;
    const webm = contentType === videoMimeTypes.webm;
    const codec = await video.getCodec();
    if (webm ? !['vp8','vp9','av1'].includes(codec) : !['avc','av1'].includes(codec)) return original;
    const audio = await input.getAudioTracks();
    const audioCodecs = await Promise.all(audio.map(track => track.getCodec()));
    if (audioCodecs.some(type => webm ? !['opus','vorbis'].includes(type) : type !== 'aac')) return original;

    try {
      directory = await navigator.storage?.getDirectory?.();
      if (directory) {
        name = 'vanok-remux-' + crypto.randomUUID();
        writer = await (await directory.getFileHandle(name, {create:true})).createWritable();
      }
    } catch (error) {
      // The private file system can be unavailable or full in a browser profile.
      console.warn('Local video staging unavailable', error);
    }
    if (!writer && file.size > memoryConversionLimit) return original;

    const target = writer ? new StreamTarget(writer, {chunked:true}) : new BufferTarget();
    output = new Output({
      format: webm ? new WebMOutputFormat() : new Mp4OutputFormat({fastStart:writer ? false : 'in-memory'}),
      target,
    });
    const conversion = await Conversion.init({input, output, copy:{mode:'forced'},
      video:{allowTransformationMetadata:true}, showWarnings:false});
    if (!conversion.isValid || conversion.discardedTracks.length) return original;
    await conversion.execute();
    const converted = writer ? await (await directory.getFileHandle(name)).getFile() : new Blob([target.buffer]);
    if (converted.size >= file.size && contentType !== videoMimeTypes.mov) return original;
    const type = webm ? videoMimeTypes.webm : videoMimeTypes.mp4;
    const extension = webm ? '.webm' : '.mp4';
    const result = new File([converted], file.name.replace(/\.[^.]+$/, '') + extension, {type});
    transferred = Boolean(writer);
    return {file:result, cleanup:writer ? () => directory.removeEntry(name) : undefined};
  } catch (error) {
    // Keep the original media when packet copying is unsupported.
    console.warn('Lossless video conversion unavailable', error);
    return original;
  } finally {
    input.dispose();
    if (!transferred) {
      if (output && output.state !== 'finalized') await output.cancel().catch(() => {});
      if (writer && !writer.locked) await writer.abort().catch(() => {});
      if (directory && name) await directory.removeEntry(name).catch(() => {});
    }
  }
}

// A muted, short loop for grid tiles only. The viewer always uses the source.
export async function makeGridClip(file) {
  if (file.size < 256000 || !globalThis.VideoEncoder) return;
  const input = new Input({formats:ALL_FORMATS, source:new BlobSource(file)});
  const target = new BufferTarget();
  const output = new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}), target});
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track?.displayWidth || !track.displayHeight) return;
    const scale = Math.min(1,480/track.displayWidth,600/track.displayHeight);
    const even = size => Math.max(2,Math.round(size*scale/2)*2);
    const job = await Conversion.init({input, output,
      video:{codec:'avc',width:even(track.displayWidth),height:even(track.displayHeight),
        fit:'contain',bitrate:720000,frameRate:24},
      audio:{discard:true}, trim:{end:6}, showWarnings:false});
    if (!job.isValid) return;
    await job.execute();
    if (target.buffer?.byteLength && target.buffer.byteLength < file.size*.8)
      return new File([target.buffer],'grid.mp4',{type:'video/mp4'});
  } finally {
    input.dispose();
    if (output.state !== 'finalized') await output.cancel().catch(()=>{});
  }
}
