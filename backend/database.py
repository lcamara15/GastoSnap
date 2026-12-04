import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATABASE = BASE_DIR / "gastosnap.db"


def conectar():
    conexion = sqlite3.connect(DATABASE)
    conexion.row_factory = sqlite3.Row
    conexion.execute("PRAGMA foreign_keys = ON")
    return conexion


def actualizar_usuarios(conexion):
    columnas = conexion.execute(
        "PRAGMA table_info(usuarios)"
    ).fetchall()

    campos = [columna["name"] for columna in columnas]

    if "codigo" not in campos:

        if "carne" in campos:
            conexion.execute("""
                ALTER TABLE usuarios
                RENAME COLUMN carne TO codigo
            """)
        else:
            conexion.execute("""
                ALTER TABLE usuarios
                ADD COLUMN codigo TEXT NOT NULL DEFAULT '0000'
                CHECK (
                    length(codigo) = 4
                    AND codigo NOT GLOB '*[^0-9]*'
                )
            """)


def inicializar_db():
    conexion = conectar()

    try:
        conexion.executescript("""
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                correo TEXT NOT NULL UNIQUE,
                codigo TEXT NOT NULL DEFAULT '0000'
                    CHECK (
                        length(codigo) = 4
                        AND codigo NOT GLOB '*[^0-9]*'
                    ),
                contrasena_hash TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS gastos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL,
                descripcion TEXT NOT NULL,
                monto_centavos INTEGER NOT NULL
                    CHECK (monto_centavos > 0),
                categoria TEXT NOT NULL,
                fecha TEXT NOT NULL,
                nota TEXT,
                fotografia TEXT,
                creado_en TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (usuario_id)
                    REFERENCES usuarios(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_gastos_usuario
            ON gastos(usuario_id);
        """)

        actualizar_usuarios(conexion)

        conexion.commit()

    except sqlite3.Error:
        conexion.rollback()
        raise

    finally:
        conexion.close()