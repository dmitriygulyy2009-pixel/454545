LyricWave — сборка APK через GitHub

1. Создай новый репозиторий на GitHub.
2. Распакуй zip и залей ВСЕ файлы в корень репозитория
   (Add file -> Upload files), КРОМЕ build.yml.
3. Add file -> Create new file. В поле имени введи:
       .github/workflows/build.yml
   (слэши сами создадут папки). Вставь туда содержимое файла build.yml. Commit.
4. Вкладка Actions -> Build APK -> дождись зелёной галочки (~5-8 мин).
5. Открой запуск -> внизу Artifacts -> LyricWave-apk -> скачай, внутри app-debug.apk.
6. Установи APK на телефон (разреши установку из неизвестных источников).

Работа в приложении:
Файлы (трек, обложка, аватарка) -> Текст (вставить текст, «Синхро» — тап по ходу трека)
-> Просмотр -> Экспорт (MP4 1080x1920, 30/60 fps) -> Поделиться в TikTok.

Нужен Android 8+ с актуальным «Android System WebView» (WebCodecs).
