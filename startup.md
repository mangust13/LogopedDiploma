# Запуск LogopedApp

## Фронтенд

### Перший запуск

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppMobile'
npm ci
```

### Адреса API для телефона

Телефон і ПК мають бути в одній мережі. Задайте `API_BASE_URL` у форматі `http://<IPv4 комп’ютера>:5000/api`.

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppMobile'
ipconfig
notepad .\src\config\env.ts
```

### Запуск Expo

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppMobile'
npm start -- --lan
```

## Azure Speech

[Azure Portal — logopedapp-speech](https://portal.azure.com/#@maks2005khrugmail.onmicrosoft.com/resource/subscriptions/509889cc-4b8d-486f-bae3-fdbbae2c4ba9/resourceGroups/LogopedApp-RG/providers/Microsoft.CognitiveServices/accounts/logopedapp-speech/overview)

### SpeechService (Python / FastAPI) — порт 5004

Перший запуск (якщо ще немає `.venv`):

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppBack\SpeechService'
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

У `.env` сервісу мають бути задані `AZURE_SPEECH_KEY` і `AZURE_SPEECH_REGION`.

Запуск в окремому PowerShell:

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppBack\SpeechService'
& .\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 5004 --reload
```

## Бекенд — п’ять окремих вікон PowerShell

Використовуються окремі БД дипломного проєкту (`LogopedDiplomaUserDb`, `LogopedDiplomaExerciseDb`, `LogopedDiplomaProgressDb`). `ExerciseService` ініціалізує дані без видалення БД.

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppBack'
dotnet run --project .\UserService\UserService.csproj --launch-profile http
```

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppBack'
dotnet run --project .\ExerciseService\ExerciseService.csproj --launch-profile http
```

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppBack'
dotnet run --project .\ProgressService\ProgressService.csproj --launch-profile http
```

```powershell
Set-Location 'D:\Univer\Bachelor\Diplom\LogopedApp\LogopedAppBack'
dotnet run --project .\ApiGateway\ApiGateway.csproj --launch-profile http
```
