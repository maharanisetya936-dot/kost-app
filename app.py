from flask import Flask, render_template, request, jsonify, session, redirect, url_for, render_template_string
from database import get_db, init_db
from datetime import datetime
from functools import wraps

app = Flask(__name__)
app.secret_key = 'kost_sejahtera_secret_key_2026'  # Ganti dengan kunci rahasia Anda
from datetime import datetime

@app.context_processor
def utility_processor():
    return {'datetime': datetime}
# Inisialisasi database pertama kali
init_db()

# ==================== LOGIN & AUTH ====================
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('logged_in'):
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated_function

def api_login_required():
    if not session.get('logged_in'):
        return jsonify({'error': 'Unauthorized'}), 401
    return None

LOGIN_FORM = '''
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login - Kost SADEWA</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet">
    <style>
        body { background: #f0f2f5; display: flex; align-items: center; min-height: 100vh; }
        .card { max-width: 400px; margin: auto; border-radius: 15px; }
    </style>
</head>
<body>
    <div class="card shadow p-4">
        <div class="text-center mb-4">
            <h3>KOST SADEWA</h3>
            <p>Silakan login Owner 
            <br> Friska Dovi Helpitnati</p>
        </div>
        {% if error %}
            <div class="alert alert-danger">{{ error }}</div>
        {% endif %}
        <form method="POST">
            <div class="mb-3">
                <label>Username</label>
                <input type="text" name="username" class="form-control" required autofocus>
            </div>
            <div class="mb-3">
                <label>Password</label>
                <input type="password" name="password" class="form-control" required>
            </div>
            <button type="submit" class="btn btn-primary w-100">Login</button>
        </form>
        <div class="text-center mt-3 small text-muted">Menjadi Pusat Kost Terbaik di Metro</div>
    </div>
</body>
</html>
'''

@app.route('/login', methods=['GET', 'POST'])
def login_page():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        if username == 'admin' and password == 'admin123':
            session['logged_in'] = True
            session['username'] = username
            return redirect(url_for('index'))
        else:
            return render_template_string(LOGIN_FORM, error='Username atau password salah!')
    return render_template_string(LOGIN_FORM, error=None)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login_page'))

@app.context_processor
def inject_user():
    return dict(username=session.get('username'))

# ==================== HALAMAN WEB (dilindungi login) ====================
@app.route('/')
@login_required
def index():
    return render_template('index.html')

@app.route('/laporan/bulanan')
@login_required
def laporan_bulanan():
    return render_template('laporan_bulanan.html')

@app.route('/print/struk/<int:id>')
@login_required
def print_struk(id):
    db = get_db()
    try:
        data = db.execute('''
            SELECT p.*, py.nama as nama_penyewa, k.nomor_kamar 
            FROM pembayaran p
            JOIN penyewa py ON p.id_penyewa = py.id
            JOIN kamar k ON py.id_kamar = k.id
            WHERE p.id = ?
        ''', (id,)).fetchone()
        if not data:
            return "Data tidak ditemukan", 404
        return render_template('print_struk.html', pembayaran=data)
    finally:
        db.close()

@app.route('/print/laporan')
@login_required
def print_laporan():
    bulan = request.args.get('bulan', datetime.now().strftime('%Y-%m'))
    db = get_db()
    try:
        penyewa_list = db.execute('''
            SELECT py.*, k.nomor_kamar, k.harga_bulanan
            FROM penyewa py
            JOIN kamar k ON py.id_kamar = k.id
            WHERE py.tanggal_keluar IS NULL
        ''').fetchall()
        
        hasil = []
        for py in penyewa_list:
            bayar = db.execute("SELECT jumlah FROM pembayaran WHERE id_penyewa = ? AND bulan = ?",
                               (py['id'], bulan)).fetchone()
            hasil.append({
                'nama': py['nama'],
                'nomor_kamar': py['nomor_kamar'],
                'harga_bulanan': py['harga_bulanan'],
                'status_bayar': 'LUNAS' if bayar else 'BELUM BAYAR',
                'jumlah_bayar': bayar['jumlah'] if bayar else 0
            })
        return render_template('print_laporan.html', bulan=bulan, penyewaList=hasil)
    finally:
        db.close()

@app.route('/print/kartu/<int:id>')
@login_required
def print_kartu(id):
    db = get_db()
    try:
        penyewa = db.execute('''
            SELECT py.*, k.nomor_kamar, k.harga_bulanan, k.tipe
            FROM penyewa py
            JOIN kamar k ON py.id_kamar = k.id
            WHERE py.id = ?
        ''', (id,)).fetchone()
        if not penyewa:
            return "Penyewa tidak ditemukan", 404
        return render_template('print_kartu.html', penyewa=penyewa)
    finally:
        db.close()

# ==================== API ENDPOINTS (dengan pengecekan login) ====================
@app.route('/api/summary')
def summary():
    auth = api_login_required()
    if auth:
        return auth
    db = get_db()
    try:
        total_kamar = db.execute("SELECT COUNT(*) FROM kamar").fetchone()[0]
        terisi = db.execute("SELECT COUNT(*) as total FROM kamar WHERE status = 'terisi'").fetchone()['total']
        kosong = total_kamar - terisi
        bulan_sekarang = datetime.now().strftime('%Y-%m')
        lunas = db.execute("SELECT SUM(jumlah) as total FROM pembayaran WHERE bulan = ?", (bulan_sekarang,)).fetchone()['total'] or 0
        
        penyewa_aktif = db.execute('''
            SELECT py.id, k.harga_bulanan FROM penyewa py
            JOIN kamar k ON py.id_kamar = k.id WHERE py.tanggal_keluar IS NULL
        ''').fetchall()
        total_tunggakan = 0
        for py in penyewa_aktif:
            sudah = db.execute("SELECT id FROM pembayaran WHERE id_penyewa = ? AND bulan = ?", (py['id'], bulan_sekarang)).fetchone()
            if not sudah:
                total_tunggakan += py['harga_bulanan']
        
        # ========== TAMBAHKAN INI ==========
        total_keseluruhan = db.execute("SELECT SUM(jumlah) as total FROM pembayaran").fetchone()['total'] or 0
        # ==================================
        
        return jsonify({
            'totalKamar': total_kamar,
            'terisi': terisi,
            'kosong': kosong,
            'totalLunas': lunas,
            'totalTunggakan': total_tunggakan,
            'totalKeseluruhan': total_keseluruhan   # <-- Pastikan ini ada
        })
    finally:
        db.close()
@app.route('/api/kamar')
def get_kamar():
    auth = api_login_required()
    if auth:
        return auth
    db = get_db()
    try:
        rows = db.execute('''
            SELECT k.*, py.nama as nama_penyewa 
            FROM kamar k
            LEFT JOIN penyewa py ON k.id_penyewa = py.id
            ORDER BY CAST(k.nomor_kamar AS INTEGER)
        ''').fetchall()
        return jsonify([dict(row) for row in rows])
    finally:
        db.close()

@app.route('/api/kamar/<int:id>/status', methods=['PUT'])
def update_kamar_status(id):
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    status = data.get('status')
    db = get_db()
    try:
        if status == 'kosong':
            kamar = db.execute("SELECT id_penyewa FROM kamar WHERE id = ?", (id,)).fetchone()
            if kamar and kamar['id_penyewa']:
                db.execute("UPDATE penyewa SET tanggal_keluar = date('now'), id_kamar = NULL WHERE id = ?", (kamar['id_penyewa'],))
                db.execute("UPDATE kamar SET status = 'kosong', id_penyewa = NULL WHERE id = ?", (id,))
            else:
                db.execute("UPDATE kamar SET status = 'kosong' WHERE id = ?", (id,))
            db.commit()
            return jsonify({'success': True})
        else:
            return jsonify({'error': 'Gunakan endpoint penyewa'}), 400
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/kamar/<int:id>/harga', methods=['PUT'])
def update_harga_kamar(id):
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    harga_baru = data.get('harga')
    if not harga_baru:
        return jsonify({'error': 'Harga harus diisi'}), 400
    db = get_db()
    try:
        db.execute("UPDATE kamar SET harga_bulanan = ? WHERE id = ?", (harga_baru, id))
        db.commit()
        return jsonify({'success': True})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/penyewa/<int:id>/harga', methods=['PUT'])
def update_harga_penyewa(id):
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    harga_baru = data.get('harga')
    if not harga_baru:
        return jsonify({'error': 'Harga harus diisi'}), 400
    db = get_db()
    try:
        penyewa = db.execute("SELECT id_kamar FROM penyewa WHERE id = ?", (id,)).fetchone()
        if not penyewa or not penyewa['id_kamar']:
            return jsonify({'error': 'Penyewa tidak memiliki kamar'}), 400
        db.execute("UPDATE kamar SET harga_bulanan = ? WHERE id = ?", (harga_baru, penyewa['id_kamar']))
        db.commit()
        return jsonify({'success': True})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/penyewa')
def get_penyewa():
    auth = api_login_required()
    if auth:
        return auth
    db = get_db()
    try:
        bulan_sekarang = datetime.now().strftime('%Y-%m')
        rows = db.execute('''
            SELECT py.*, k.nomor_kamar, k.harga_bulanan 
            FROM penyewa py
            JOIN kamar k ON py.id_kamar = k.id
            WHERE py.tanggal_keluar IS NULL
            ORDER BY py.id DESC
        ''').fetchall()
        hasil = []
        for py in rows:
            bayar = db.execute("SELECT id FROM pembayaran WHERE id_penyewa = ? AND bulan = ?", (py['id'], bulan_sekarang)).fetchone()
            hasil.append({
                'id': py['id'],
                'nama': py['nama'],
                'telepon': py['telepon'],
                'nomor_kamar': py['nomor_kamar'],
                'tanggal_mulai': py['tanggal_mulai'],
                'harga_bulanan': py['harga_bulanan'],
                'status_pembayaran': 'Lunas' if bayar else 'Belum Bayar'
            })
        return jsonify(hasil)
    finally:
        db.close()

@app.route('/api/penyewa', methods=['POST'])
def add_penyewa():
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    required = ['nama', 'telepon', 'id_kamar', 'tanggal_mulai', 'harga']
    if not all(k in data for k in required):
        return jsonify({'error': 'Semua field harus diisi (termasuk harga)'}), 400
    db = get_db()
    try:
        kamar = db.execute("SELECT status, id_penyewa FROM kamar WHERE id = ?", (data['id_kamar'],)).fetchone()
        if not kamar or kamar['status'] != 'kosong' or kamar['id_penyewa'] is not None:
            return jsonify({'error': 'Kamar tidak tersedia'}), 400
        db.execute("UPDATE kamar SET harga_bulanan = ? WHERE id = ?", (data['harga'], data['id_kamar']))
        cursor = db.execute('''
            INSERT INTO penyewa (nama, telepon, id_kamar, tanggal_mulai, tanggal_keluar)
            VALUES (?, ?, ?, ?, NULL)
        ''', (data['nama'], data['telepon'], data['id_kamar'], data['tanggal_mulai']))
        id_penyewa = cursor.lastrowid
        db.execute("UPDATE kamar SET status = 'terisi', id_penyewa = ? WHERE id = ?", (id_penyewa, data['id_kamar']))
        db.commit()
        return jsonify({'success': True, 'id': id_penyewa})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/penyewa/<int:id>', methods=['PUT'])
def edit_penyewa(id):
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    db = get_db()
    try:
        db.execute("UPDATE penyewa SET nama = ?, telepon = ? WHERE id = ?", (data['nama'], data['telepon'], id))
        db.commit()
        return jsonify({'success': True})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/penyewa/<int:id>', methods=['DELETE'])
def delete_penyewa(id):
    auth = api_login_required()
    if auth:
        return auth
    db = get_db()
    try:
        penyewa = db.execute("SELECT id_kamar FROM penyewa WHERE id = ?", (id,)).fetchone()
        if penyewa and penyewa['id_kamar']:
            db.execute("UPDATE penyewa SET tanggal_keluar = date('now'), id_kamar = NULL WHERE id = ?", (id,))
            db.execute("UPDATE kamar SET status = 'kosong', id_penyewa = NULL WHERE id = ?", (penyewa['id_kamar'],))
        else:
            db.execute("UPDATE penyewa SET tanggal_keluar = date('now'), id_kamar = NULL WHERE id = ?", (id,))
        db.commit()
        return jsonify({'success': True})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/penyewa/<int:id>/pindah', methods=['POST'])
def pindah_kamar(id):
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    id_kamar_baru = data.get('id_kamar_baru')
    db = get_db()
    try:
        kamar_baru = db.execute("SELECT status, id_penyewa FROM kamar WHERE id = ?", (id_kamar_baru,)).fetchone()
        if not kamar_baru or kamar_baru['status'] != 'kosong' or kamar_baru['id_penyewa'] is not None:
            return jsonify({'error': 'Kamar baru tidak tersedia'}), 400
        penyewa = db.execute("SELECT id_kamar FROM penyewa WHERE id = ?", (id,)).fetchone()
        if not penyewa:
            return jsonify({'error': 'Penyewa tidak ditemukan'}), 404
        if penyewa['id_kamar']:
            db.execute("UPDATE kamar SET status = 'kosong', id_penyewa = NULL WHERE id = ?", (penyewa['id_kamar'],))
        db.execute("UPDATE penyewa SET id_kamar = ? WHERE id = ?", (id_kamar_baru, id))
        db.execute("UPDATE kamar SET status = 'terisi', id_penyewa = ? WHERE id = ?", (id, id_kamar_baru))
        db.commit()
        return jsonify({'success': True})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/pembayaran')
def get_pembayaran():
    auth = api_login_required()
    if auth:
        return auth
    bulan = request.args.get('bulan')
    db = get_db()
    try:
        if bulan:
            rows = db.execute('''
                SELECT p.*, py.nama as nama_penyewa, k.nomor_kamar 
                FROM pembayaran p
                JOIN penyewa py ON p.id_penyewa = py.id
                JOIN kamar k ON py.id_kamar = k.id
                WHERE p.bulan = ?
                ORDER BY p.tanggal_bayar DESC
            ''', (bulan,)).fetchall()
        else:
            rows = db.execute('''
                SELECT p.*, py.nama as nama_penyewa, k.nomor_kamar 
                FROM pembayaran p
                JOIN penyewa py ON p.id_penyewa = py.id
                JOIN kamar k ON py.id_kamar = k.id
                ORDER BY p.tanggal_bayar DESC
            ''').fetchall()
        return jsonify([dict(row) for row in rows])
    finally:
        db.close()

@app.route('/api/pembayaran', methods=['POST'])
def add_pembayaran():
    auth = api_login_required()
    if auth:
        return auth
    data = request.json
    required = ['id_penyewa', 'bulan', 'jumlah', 'tanggal_bayar', 'metode']
    if not all(k in data for k in required):
        return jsonify({'error': 'Semua field wajib diisi'}), 400
    db = get_db()
    try:
        cek = db.execute("SELECT id FROM pembayaran WHERE id_penyewa = ? AND bulan = ?",
                         (data['id_penyewa'], data['bulan'])).fetchone()
        if cek:
            return jsonify({'error': 'Pembayaran untuk bulan ini sudah tercatat'}), 400
        db.execute('''
            INSERT INTO pembayaran (id_penyewa, bulan, jumlah, tanggal_bayar, metode, keterangan)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (data['id_penyewa'], data['bulan'], data['jumlah'], data['tanggal_bayar'], data['metode'], data.get('keterangan', '')))
        db.commit()
        return jsonify({'success': True})
    except Exception as e:
        db.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        db.close()

@app.route('/api/kamar/kosong')
def kamar_kosong():
    auth = api_login_required()
    if auth:
        return auth
    db = get_db()
    try:
        rows = db.execute("SELECT id, nomor_kamar, harga_bulanan FROM kamar WHERE status = 'kosong' ORDER BY CAST(nomor_kamar AS INTEGER)").fetchall()
        return jsonify([dict(row) for row in rows])
    finally:
        db.close()

@app.route('/api/penyewa/semua')
def semua_penyewa():
    auth = api_login_required()
    if auth:
        return auth
    db = get_db()
    try:
        rows = db.execute('''
            SELECT py.id, py.nama, k.nomor_kamar, k.harga_bulanan 
            FROM penyewa py
            JOIN kamar k ON py.id_kamar = k.id
            WHERE py.tanggal_keluar IS NULL
            ORDER BY py.nama
        ''').fetchall()
        return jsonify([dict(row) for row in rows])
    finally:
        db.close()

@app.route('/api/laporan/bulanan')
def api_laporan_bulanan():
    auth = api_login_required()
    if auth:
        return auth
    bulan = request.args.get('bulan')
    if not bulan:
        bulan = datetime.now().strftime('%Y-%m')
    db = get_db()
    try:
        # Hitung total pemasukan berdasarkan tanggal_bayar
        total_row = db.execute('''
            SELECT SUM(jumlah) as total 
            FROM pembayaran 
            WHERE strftime('%Y-%m', tanggal_bayar) = ?
        ''', (bulan,)).fetchone()
        total = total_row['total'] if total_row['total'] is not None else 0
        
        details = db.execute('''
            SELECT 
                k.nomor_kamar,
                py.nama as nama_penyewa,
                p.tanggal_bayar,
                p.jumlah,
                p.metode,
                p.bulan as bulan_sewa
            FROM pembayaran p
            JOIN penyewa py ON p.id_penyewa = py.id
            JOIN kamar k ON py.id_kamar = k.id
            WHERE strftime('%Y-%m', p.tanggal_bayar) = ?
            ORDER BY CAST(k.nomor_kamar AS INTEGER), p.tanggal_bayar ASC
        ''', (bulan,)).fetchall()
        
        # Debug: cetak hasil ke terminal
        print(f"Laporan bulan {bulan} - total={total}, details_count={len(details)}")
        
        return jsonify({
            'bulan': bulan,
            'total_pemasukan': total,
            'details': [dict(row) for row in details]
        })
    finally:
        db.close()

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=8080)