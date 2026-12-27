# Index R3

Эксперименты используют публичный снимок из scroll-hybrid/catalog/published.json и медиа из этой же копии сайта. Запускай из корня ветки codex/index-r3 на Mac с Python 3.9 или новее.

- Rail — python3 index-rail/serve.py и http://127.0.0.1:8799/
- Center — python3 index-center/serve.py и http://127.0.0.1:8798/

Rail подключает семь дополнительных OTF из локальной папки Downloads/New Folder With Items 2, если они есть на компьютере. Сами шрифты не входят в репозиторий. Без них эти образцы пропускаются.

Эти прототипы работают через собственные серверы Python. Для переноса в /index потребуется интеграция с основным интерфейсом и API.
