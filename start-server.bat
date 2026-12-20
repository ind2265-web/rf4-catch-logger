@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo  RF4 조과 스냅 메모장 - 로컬 서버 (http://localhost:8000/)
echo  이 검은 창을 닫으면 서버가 꺼집니다.
echo  브라우저(Chrome/Edge)에서 열린 주소를 그대로 사용하세요.
echo ============================================================
echo.
where py >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8000/"
  py -m http.server 8000
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    start "" "http://localhost:8000/"
    python -m http.server 8000
  ) else (
    echo Python 이 설치되어 있지 않습니다.
    echo 대신 Node.js 가 있으면:  npx serve .
    echo 또는 README 의 Cloudflare Workers 배포 방법을 사용하세요.
    pause
  )
)
