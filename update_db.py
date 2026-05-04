import sqlite3

conn = sqlite3.connect('kost.db')
cursor = conn.cursor()

# 1. Buat tabel cabang
cursor.execute('''
CREATE TABLE IF NOT EXISTS cabang (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kode TEXT UNIQUE NOT NULL,
    nama TEXT NOT NULL,
    alamat TEXT
)
''')

# 2. Tambahkan kolom kode_cabang ke tabel kamar (default 'A' untuk cabang pertama)
try:
    cursor.execute("ALTER TABLE kamar ADD COLUMN kode_cabang TEXT DEFAULT 'A'")
except sqlite3.OperationalError:
    pass  # kolom sudah ada

# 3. Tambahkan kolom kode_cabang ke tabel penyewa (opsional, untuk pelacakan asal cabang)
try:
    cursor.execute("ALTER TABLE penyewa ADD COLUMN kode_cabang TEXT")
except sqlite3.OperationalError:
    pass

# 4. Isi data cabang sesuai kebutuhan Anda (contoh 7 cabang)
cabang_data = [
    ('A', 'Kost A', 'Jl. Merdeka No.1 - 20 kamar'),
    ('B', 'Kost B', 'Jl. Merdeka No.2 - 30 kamar'),
    ('C', 'Kost C', 'Jl. Sudirman No.5 - 25 kamar'),
    ('D', 'Kost D', 'Jl. Sudirman No.6 - 25 kamar'),
    ('E', 'Kost E', 'Jl. Thamrin No.10 - 20 kamar'),
    ('F', 'Kost F', 'Jl. Thamrin No.11 - 30 kamar'),
    ('G', 'Kost G', 'Jl. Gatot Subroto No.8 - 25 kamar')
]
cursor.executemany("INSERT OR IGNORE INTO cabang (kode, nama, alamat) VALUES (?, ?, ?)", cabang_data)

# 5. Update kamar yang sudah ada: beri kode_cabang 'A' untuk semua (asumsi sebelumnya hanya cabang A)
cursor.execute("UPDATE kamar SET kode_cabang = 'A' WHERE kode_cabang IS NULL")

# 6. Tambahkan indeks untuk performa
cursor.execute("CREATE INDEX IF NOT EXISTS idx_kamar_cabang ON kamar(kode_cabang)")
cursor.execute("CREATE INDEX IF NOT EXISTS idx_penyewa_cabang ON penyewa(kode_cabang)")

conn.commit()
conn.close()
print("Database berhasil diupdate untuk multi-cabang.")