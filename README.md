# GastoSnap

Aplicación móvil híbrida orientada a la gestión de finanzas personales, que facilita el registro, clasificación y consulta de los gastos, incorporando comprobantes fotográficos y mecanismos de autenticación de usuarios.

## Funcionalidades principales

- Registro y autenticación de usuarios.
- Persistencia de sesión con JWT y Capacitor Preferences.
- Protección de rutas.
- Registro de movimientos financieros.
- Formularios reactivos y validaciones personalizadas.
- Captura de comprobantes con la cámara del dispositivo.
- Fotografía obligatoria para gastos iguales o superiores a Q100.00.
- Nota obligatoria para la categoría Otros.
- Historial de movimientos y filtrado por categoría.
- Cálculo dinámico del importe acumulado.
- Visualización de comprobantes fotográficos.
- Eliminación de movimientos con confirmación.
- Cierre de sesión.

## Tecnologías utilizadas

### Frontend

- Ionic Framework
- Angular y TypeScript
- Capacitor 7
- HTML y SCSS
- Ionicons

### Backend

- Python
- Flask
- SQLite
- Flask-JWT-Extended
- Flask-CORS

### Entorno móvil

- Android SDK
- Gradle
- Java
- Android Debug Bridge (ADB)

## Estructura del proyecto

```text
GastoSnap/
├── app/
│   ├── android/
│   ├── src/
│   ├── capacitor.config.ts
│   ├── package.json
│   └── package-lock.json
├── backend/
│   ├── app.py
│   ├── database.py
│   └── requirements.txt
├── .gitignore
└── README.md
```

## Requisitos previos

- Node.js y npm.
- Ionic CLI.
- Python 3.
- Android SDK y Platform Tools.
- Entorno Java compatible con Gradle.
- Dispositivo Android con depuración USB habilitada.

## Configuración y ejecución del backend

Desde la carpeta principal del proyecto, ejecutar los siguientes comandos en PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

El servidor se ejecutará en:

```text
http://127.0.0.1:5000
```

La base de datos SQLite y los recursos locales necesarios se inicializan durante la ejecución del servidor.

## Configuración del frontend

Desde la carpeta principal del proyecto:

```powershell
cd app
npm ci
```

Si Ionic CLI no se encuentra instalado:

```powershell
npm install -g @ionic/cli
```

Para ejecutar el cliente en el navegador:

```powershell
ionic serve
```

## Compilación para Android

Desde el directorio app:

```powershell
ionic build
npx cap sync android
```

El proyecto nativo de Android se encuentra incluido en el repositorio.

Para generar el paquete APK, configurar JAVA_HOME con la ubicación del entorno Java instalado y verificar la disponibilidad del Android SDK.

```powershell
cd android
.\gradlew.bat assembleDebug --no-daemon --max-workers=2
```

El archivo APK se generará en:

```text
app/android/app/build/outputs/apk/debug/app-debug.apk
```

## Conexión con el dispositivo físico

Conectar el dispositivo Android por USB, habilitar la depuración USB y ejecutar:

```powershell
adb devices
adb reverse tcp:5000 tcp:5000
adb reverse --list
```

Desde el directorio app/android, instalar el paquete generado:

```powershell
adb install -r ".\app\build\outputs\apk\debug\app-debug.apk"
```

Si ADB no está configurado en la variable PATH de Windows, utilizar la ruta correspondiente a adb.exe dentro del directorio platform-tools del Android SDK.

Mantener el servidor Flask activo durante la ejecución de la aplicación.

## Consideraciones

- La dirección del servidor se configura en app/src/app/config/api.ts.
- La comunicación HTTP corresponde al entorno local de desarrollo y pruebas.
- Cada usuario puede crear su propia cuenta desde la aplicación.
- Los registros financieros y comprobantes se almacenan de forma independiente para cada usuario.
- La base de datos, las fotografías, las claves privadas y las dependencias generadas se excluyen del repositorio.

## GastoSnap — 2026
