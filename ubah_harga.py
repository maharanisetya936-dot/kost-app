import sqlite3

conn = sqlite3.connect('kost.db')
cursor = conn.cursor()

# Contoh: ubah kamar nomor 10 menjadi Rp 1.250.000
cursor.execute("UPDATE kamar SET harga_bulanan = 1250000 WHERE nomor_kamar = '10'")

# Contoh: ubah semua kamar VIP menjadi Rp 1.700.000
cursor.execute("UPDATE kamar SET harga_bulanan = 1700000 WHERE tipe = 'VIP'")

conn.commit()
conn.close()
print("Harga berhasil diubah.")