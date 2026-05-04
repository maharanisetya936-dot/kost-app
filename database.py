import sqlite3
import os

import os
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, 'kost.db')

def get_db():
    """Membuka koneksi database dengan timeout 10 detik"""
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    # Tabel kamar
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS kamar (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nomor_kamar TEXT UNIQUE NOT NULL,
            tipe TEXT NOT NULL,
            harga_bulanan INTEGER NOT NULL,
            status TEXT DEFAULT 'kosong',
            id_penyewa INTEGER NULL
        )
    ''')
    
    # Tabel penyewa
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS penyewa (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nama TEXT NOT NULL,
            telepon TEXT NOT NULL,
            id_kamar INTEGER UNIQUE,
            tanggal_mulai TEXT NOT NULL,
            tanggal_keluar TEXT NULL,
            FOREIGN KEY(id_kamar) REFERENCES kamar(id) ON DELETE SET NULL
        )
    ''')
    
    # Tabel pembayaran
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS pembayaran (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            id_penyewa INTEGER NOT NULL,
            bulan TEXT NOT NULL,
            jumlah INTEGER NOT NULL,
            tanggal_bayar TEXT NOT NULL,
            metode TEXT NOT NULL,
            keterangan TEXT,
            FOREIGN KEY(id_penyewa) REFERENCES penyewa(id) ON DELETE CASCADE
        )
    ''')
    
    # Seed 100 kamar jika kosong
    cursor.execute("SELECT COUNT(*) as total FROM kamar")
    if cursor.fetchone()['total'] == 0:
        for i in range(1, 101):
            if i > 90:
                tipe, harga = 'VIP', 1500000
            else:
                tipe, harga = 'Standar', 1000000
            cursor.execute(
                "INSERT INTO kamar (nomor_kamar, tipe, harga_bulanan, status) VALUES (?, ?, ?, 'kosong')",
                (str(i), tipe, harga)
            )
        print("✅ 100 kamar berhasil di-seed.")
    
    conn.commit()
    conn.close()
    print("✅ Database SQLite siap digunakan.")