// Single Page Application - Versi Final dengan semua fitur
let currentPage = 'dashboard';

// Fungsi fetchAPI dengan penanganan 401 (login session habis)
async function fetchAPI(url, options = {}) {
    try {
        const res = await fetch(url, options);
        if (res.status === 401) {
            window.location.href = '/login';
            throw new Error('Sesi habis, silakan login ulang');
        }
        if (!res.ok) throw new Error(await res.text());
        return await res.json();
    } catch (err) {
        showAlert(err.message, 'danger');
        throw err;
    }
}

// Fungsi menampilkan alert sementara
function showAlert(msg, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
    alertDiv.role = 'alert';
    alertDiv.innerHTML = `${msg} <button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
    const mainContent = document.getElementById('main-content');
    mainContent.insertBefore(alertDiv, mainContent.firstChild);
    setTimeout(() => alertDiv.remove(), 3000);
}

// Event listener untuk menu navigasi
document.querySelectorAll('[data-page]').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = link.getAttribute('data-page');
        loadPage(page);
        const navbarCollapse = document.querySelector('.navbar-collapse');
        if (navbarCollapse && navbarCollapse.classList.contains('show')) {
            new bootstrap.Collapse(navbarCollapse).hide();
        }
    });
});

async function loadPage(page) {
    currentPage = page;
    document.getElementById('page-title').innerText = page.charAt(0).toUpperCase() + page.slice(1);
    const contentDiv = document.getElementById('main-content');
    contentDiv.innerHTML = '<div class="text-center py-5"><i class="fas fa-spinner fa-spin fa-2x"></i><br>Memuat...</div>';
    if (page === 'dashboard') await loadDashboard();
    else if (page === 'kamar') await loadKamar();
    else if (page === 'penyewa') await loadPenyewa();
    else if (page === 'pembayaran') await loadPembayaran();
    else if (page === 'laporan') loadLaporan();
}

// ==================== DASHBOARD ====================
async function loadDashboard() {
    const summary = await fetchAPI('/api/summary');
    // Pastikan totalKeseluruhan tidak undefined (backend harus mengirim)
    const totalKeseluruhan = summary.totalKeseluruhan || 0;
    const html = `
        <div class="row g-3">
            <div class="col-6 col-md-3">
                <div class="card card-dashboard shadow h-100" style="border-left: 4px solid #4e73df;">
                    <div class="card-body">
                        <div class="text-xs fw-bold text-primary">Total Kamar</div>
                        <div class="h5 mb-0">${summary.totalKamar}</div>
                        <i class="fas fa-door-open float-end text-muted"></i>
                    </div>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="card card-dashboard shadow h-100" style="border-left: 4px solid #1cc88a;">
                    <div class="card-body">
                        <div class="text-xs fw-bold text-success">Kamar Terisi</div>
                        <div class="h5 mb-0">${summary.terisi}</div>
                        <i class="fas fa-user float-end text-muted"></i>
                    </div>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="card card-dashboard shadow h-100" style="border-left: 4px solid #f6c23e;">
                    <div class="card-body">
                        <div class="text-xs fw-bold text-warning">Kamar Kosong</div>
                        <div class="h5 mb-0">${summary.kosong}</div>
                        <i class="fas fa-bed float-end text-muted"></i>
                    </div>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="card card-dashboard shadow h-100" style="border-left: 4px solid #36b9cc;">
                    <div class="card-body">
                        <div class="text-xs fw-bold text-info">Pendapatan Bulan Ini</div>
                        <div class="h5 mb-0">Rp ${new Intl.NumberFormat('id-ID').format(summary.totalLunas)}</div>
                        <i class="fas fa-dollar-sign float-end text-muted"></i>
                    </div>
                </div>
            </div>
        </div>
        <div class="row mt-4">
            <div class="col-12 col-md-6">
                <div class="card shadow">
                    <div class="card-header bg-warning text-dark">Total Tunggakan</div>
                    <div class="card-body">
                        <h3>Rp ${new Intl.NumberFormat('id-ID').format(summary.totalTunggakan)}</h3>
                        <p class="text-muted">Penyewa yang belum bayar bulan ini</p>
                    </div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="card shadow">
                    <div class="card-header bg-success text-white">Total Pendapatan Keseluruhan</div>
                    <div class="card-body">
                        <h3>Rp ${new Intl.NumberFormat('id-ID').format(totalKeseluruhan)}</h3>
                        <p class="text-muted">Dari semua pembayaran yang tercatat</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.getElementById('main-content').innerHTML = html;
}

// ==================== KAMAR ====================
let kamarDataGlobal = [];
let filterStatusKamar = 'semua';

async function loadKamar() {
    let kamarList = await fetchAPI('/api/kamar');
    // Urutkan berdasarkan nomor kamar secara numerik
    kamarList.sort((a, b) => parseInt(a.nomor_kamar) - parseInt(b.nomor_kamar));
    kamarDataGlobal = kamarList;

    const filterHTML = `
        <div class="row mb-3">
            <div class="col-md-3">
                <label>Filter Status:</label>
                <select id="filterStatusKamar" class="form-select">
                    <option value="semua">Semua Kamar</option>
                    <option value="terisi">Terisi</option>
                    <option value="kosong">Kosong</option>
                </select>
            </div>
            <div class="col-md-3 align-self-end">
                <button id="btnApplyFilterKamar" class="btn btn-primary">Terapkan Filter</button>
            </div>
        </div>
        <div class="table-responsive" id="kamarTableContainer"></div>
    `;
    document.getElementById('main-content').innerHTML = filterHTML;

    function renderKamarTable() {
        let filtered = [...kamarDataGlobal];
        if (filterStatusKamar === 'terisi') filtered = filtered.filter(k => k.status === 'terisi');
        else if (filterStatusKamar === 'kosong') filtered = filtered.filter(k => k.status === 'kosong');

        let html = `<table class="table table-bordered table-hover table-sm">
            <thead class="table-dark">
                <tr><th>No.</th><th>Tipe</th><th>Harga</th><th>Status</th><th>Penyewa</th><th>Aksi</th></tr>
            </thead>
            <tbody>`;
        for (const k of filtered) {
            html += `<tr>
                <td>${k.nomor_kamar}</td>
                <td>${k.tipe}</td>
                <td>Rp ${new Intl.NumberFormat('id-ID').format(k.harga_bulanan)}</td>
                <td><span class="badge bg-${k.status === 'terisi' ? 'success' : 'secondary'}">${k.status === 'terisi' ? 'Terisi' : 'Kosong'}</span></td>
                <td>${k.nama_penyewa || '-'}</td>
                <td>
                    <button class="btn btn-sm btn-warning" onclick="editHargaKamar(${k.id}, ${k.harga_bulanan})" title="Edit Harga"><i class="fas fa-edit"></i></button>
                    ${k.status === 'terisi' ? `<button class="btn btn-sm btn-danger" onclick="kosongkanKamar(${k.id})" title="Kosongkan"><i class="fas fa-trash"></i></button>` : ''}
                </td>
            </tr>`;
        }
        html += `</tbody></table>`;
        document.getElementById('kamarTableContainer').innerHTML = html;
    }

    document.getElementById('filterStatusKamar').value = filterStatusKamar;
    document.getElementById('btnApplyFilterKamar').addEventListener('click', () => {
        filterStatusKamar = document.getElementById('filterStatusKamar').value;
        renderKamarTable();
    });
    renderKamarTable();
}

window.editHargaKamar = async (id, hargaLama) => {
    const hargaBaru = prompt('Masukkan harga baru (dalam Rupiah, tanpa titik/koma):', hargaLama);
    if (hargaBaru && !isNaN(parseInt(hargaBaru))) {
        const hargaInt = parseInt(hargaBaru);
        if (hargaInt > 0) {
            await fetchAPI(`/api/kamar/${id}/harga`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ harga: hargaInt }) });
            loadPage('kamar');
            showAlert('Harga kamar berhasil diubah', 'success');
        } else showAlert('Harga harus lebih dari 0', 'danger');
    }
};

window.kosongkanKamar = async (idKamar) => {
    if (confirm('Yakin ingin mengosongkan kamar ini? Penyewa akan dicatat keluar.')) {
        await fetchAPI(`/api/kamar/${idKamar}/status`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'kosong' }) });
        loadPage('kamar');
        showAlert('Kamar berhasil dikosongkan', 'success');
    }
};

// ==================== PENYEWA ====================
let penyewaDataGlobal = [];

async function loadPenyewa() {
    const [penyewaList, kamarKosong] = await Promise.all([fetchAPI('/api/penyewa'), fetchAPI('/api/kamar/kosong')]);
    kamarKosong.sort((a, b) => parseInt(a.nomor_kamar) - parseInt(b.nomor_kamar));
    penyewaDataGlobal = penyewaList;

    const html = `
        <div class="card mb-4 shadow">
            <div class="card-header bg-primary text-white">Tambah Penyewa Baru</div>
            <div class="card-body">
                <form id="formTambahPenyewa">
                    <div class="row g-2">
                        <div class="col-12 col-md-3"><input type="text" class="form-control" id="nama" placeholder="Nama Lengkap" required></div>
                        <div class="col-12 col-md-3"><input type="text" class="form-control" id="telepon" placeholder="No. Telepon" required></div>
                        <div class="col-12 col-md-2">
                            <select id="id_kamar" class="form-select" required>
                                <option value="">Pilih Kamar</option>
                                ${kamarKosong.map(k => `<option value="${k.id}" data-harga="${k.harga_bulanan}">Kamar ${k.nomor_kamar} (Rp ${new Intl.NumberFormat('id-ID').format(k.harga_bulanan)})</option>`).join('')}
                            </select>
                        </div>
                        <div class="col-12 col-md-2"><input type="number" id="harga" class="form-control" placeholder="Harga Sewa" required step="10000"></div>
                        <div class="col-12 col-md-2"><input type="date" class="form-control" id="tanggal_mulai" required></div>
                        <div class="col-12 col-md-2"><button type="submit" class="btn btn-primary w-100">Simpan</button></div>
                    </div>
                </form>
            </div>
        </div>
        <div class="card mb-3">
            <div class="card-header bg-secondary text-white">Filter & Urutan Penyewa</div>
            <div class="card-body">
                <div class="row g-2">
                    <div class="col-md-3">
                        <label>Status Pembayaran</label>
                        <select id="filterStatusBayar" class="form-select">
                            <option value="semua">Semua</option>
                            <option value="lunas">Lunas</option>
                            <option value="belum">Belum Bayar</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label>Urutkan berdasarkan</label>
                        <select id="filterUrutan" class="form-select">
                            <option value="kamar">Nomor Kamar (1-100)</option>
                            <option value="nama">Nama Penyewa</option>
                        </select>
                    </div>
                    <div class="col-md-4">
                        <label>Cari (Nama / Kamar)</label>
                        <input type="text" id="filterSearch" class="form-control" placeholder="Ketik nama atau nomor kamar...">
                    </div>
                    <div class="col-md-2 d-flex align-items-end">
                        <button id="btnApplyFilterPenyewa" class="btn btn-primary me-2">Terapkan</button>
                        <button id="btnResetFilter" class="btn btn-secondary">Reset</button>
                    </div>
                </div>
            </div>
        </div>
        <div class="table-responsive" id="penyewaTableContainer"></div>
    `;
    document.getElementById('main-content').innerHTML = html;

    function renderPenyewaTable() {
        let filtered = [...penyewaDataGlobal];
        const statusFilter = document.getElementById('filterStatusBayar').value;
        const searchText = document.getElementById('filterSearch').value.toLowerCase();
        const urutan = document.getElementById('filterUrutan').value;

        if (statusFilter !== 'semua') {
            filtered = filtered.filter(p => statusFilter === 'lunas' ? p.status_pembayaran === 'Lunas' : p.status_pembayaran === 'Belum Bayar');
        }
        if (searchText) {
            filtered = filtered.filter(p => p.nama.toLowerCase().includes(searchText) || p.nomor_kamar.toString().includes(searchText));
        }
        // Sorting berdasarkan pilihan
        if (urutan === 'kamar') {
            filtered.sort((a, b) => parseInt(a.nomor_kamar) - parseInt(b.nomor_kamar));
        } else if (urutan === 'nama') {
            filtered.sort((a, b) => a.nama.localeCompare(b.nama));
        }

        let tableHtml = `<table class="table table-striped table-sm">
            <thead class="table-dark">
                <tr><th>Nama</th><th>Telepon</th><th>Kamar</th><th>Mulai</th><th>Harga Sewa</th><th>Status Bayar</th><th>Aksi</th></tr>
            </thead>
            <tbody>`;
        if (filtered.length === 0) {
            tableHtml += `<tr><td colspan="7" class="text-center">Tidak ada data penyewa</td></tr>`;
        } else {
            filtered.forEach(p => {
                tableHtml += `<tr>
                    <td>${p.nama}</td>
                    <td>${p.telepon}</td>
                    <td>${p.nomor_kamar}</td>
                    <td>${p.tanggal_mulai}</td>
                    <td>Rp ${new Intl.NumberFormat('id-ID').format(p.harga_bulanan)}</td>
                    <td><span class="badge bg-${p.status_pembayaran === 'Lunas' ? 'success' : 'danger'}">${p.status_pembayaran}</span></td>
                    <td>
                        <div class="btn-group" role="group">
                            <button class="btn btn-sm btn-warning" onclick="editPenyewa(${p.id}, '${p.nama}', '${p.telepon}')" title="Edit"><i class="fas fa-edit"></i></button>
                            <button class="btn btn-sm btn-info" onclick="editHargaPenyewa(${p.id}, ${p.harga_bulanan})" title="Edit Harga"><i class="fas fa-money-bill"></i></button>
                            <button class="btn btn-sm btn-info" onclick="pindahKamar(${p.id})" title="Pindah Kamar"><i class="fas fa-exchange-alt"></i></button>
                            <button class="btn btn-sm btn-danger" onclick="hapusPenyewa(${p.id})" title="Keluar"><i class="fas fa-sign-out-alt"></i></button>
                            <button class="btn btn-sm btn-secondary" onclick="cetakKartu(${p.id})" title="Cetak Kartu"><i class="fas fa-print"></i></button>
                        </div>
                    </td>
                </tr>`;
            });
        }
        tableHtml += `</tbody></table>`;
        document.getElementById('penyewaTableContainer').innerHTML = tableHtml;
    }

    document.getElementById('btnApplyFilterPenyewa').addEventListener('click', renderPenyewaTable);
    document.getElementById('btnResetFilter').addEventListener('click', () => {
        document.getElementById('filterStatusBayar').value = 'semua';
        document.getElementById('filterSearch').value = '';
        document.getElementById('filterUrutan').value = 'kamar';
        renderPenyewaTable();
    });

    // Form tambah penyewa
    const selectKamar = document.getElementById('id_kamar');
    const inputHarga = document.getElementById('harga');
    selectKamar.addEventListener('change', () => {
        const selected = selectKamar.options[selectKamar.selectedIndex];
        const harga = selected.getAttribute('data-harga');
        if (harga) inputHarga.value = harga;
        else inputHarga.value = '';
    });
    document.getElementById('formTambahPenyewa').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            nama: document.getElementById('nama').value,
            telepon: document.getElementById('telepon').value,
            id_kamar: selectKamar.value,
            harga: inputHarga.value,
            tanggal_mulai: document.getElementById('tanggal_mulai').value
        };
        if (!data.harga || parseInt(data.harga) <= 0) {
            showAlert('Harga harus diisi dan lebih dari 0', 'danger');
            return;
        }
        await fetchAPI('/api/penyewa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        loadPage('penyewa');
        showAlert('Penyewa berhasil ditambahkan', 'success');
    });
    renderPenyewaTable();
}

// Fungsi-fungsi aksi penyewa
window.editPenyewa = async (id, namaLama, telpLama) => {
    const nama = prompt('Nama baru:', namaLama);
    const telepon = prompt('Telepon baru:', telpLama);
    if (nama && telepon) {
        await fetchAPI(`/api/penyewa/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nama, telepon }) });
        loadPage('penyewa');
        showAlert('Data penyewa diupdate', 'success');
    }
};

window.editHargaPenyewa = async (id, hargaLama) => {
    const hargaBaru = prompt('Masukkan harga sewa baru (dalam Rupiah, tanpa titik/koma):', hargaLama);
    if (hargaBaru && !isNaN(parseInt(hargaBaru))) {
        const hargaInt = parseInt(hargaBaru);
        if (hargaInt > 0) {
            await fetchAPI(`/api/penyewa/${id}/harga`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ harga: hargaInt }) });
            loadPage('penyewa');
            showAlert('Harga sewa berhasil diubah', 'success');
        } else showAlert('Harga harus lebih dari 0', 'danger');
    }
};

window.pindahKamar = async (idPenyewa) => {
    const kamarKosong = await fetchAPI('/api/kamar/kosong');
    kamarKosong.sort((a, b) => parseInt(a.nomor_kamar) - parseInt(b.nomor_kamar));
    let pesan = 'Masukkan ID kamar baru:\n';
    kamarKosong.forEach(k => { pesan += `${k.nomor_kamar} (ID:${k.id})\n`; });
    const pilihan = prompt(pesan);
    if (pilihan) {
        const idBaru = parseInt(pilihan);
        if (kamarKosong.some(k => k.id === idBaru)) {
            await fetchAPI(`/api/penyewa/${idPenyewa}/pindah`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id_kamar_baru: idBaru }) });
            loadPage('penyewa');
            showAlert('Pindah kamar berhasil', 'success');
        } else showAlert('ID kamar tidak valid', 'danger');
    }
};

window.hapusPenyewa = async (id) => {
    if (confirm('Hapus penyewa (keluar kost)?')) {
        await fetchAPI(`/api/penyewa/${id}`, { method: 'DELETE' });
        loadPage('penyewa');
        showAlert('Penyewa telah keluar', 'success');
    }
};

window.cetakKartu = (id) => {
    window.open(`/print/kartu/${id}`, '_blank');
};

// ==================== PEMBAYARAN ====================
async function loadPembayaran() {
    const penyewaList = await fetchAPI('/api/penyewa/semua');
    penyewaList.sort((a, b) => a.nama.localeCompare(b.nama));

    const html = `
        <div class="card mb-4 shadow">
            <div class="card-header bg-success text-white">Tambah Pembayaran</div>
            <div class="card-body">
                <form id="formPembayaran">
                    <div class="row g-2">
                        <div class="col-12 col-md-3"><select id="id_penyewa" class="form-select" required><option value="">Pilih Penyewa</option>${penyewaList.map(p => `<option value="${p.id}" data-harga="${p.harga_bulanan}">${p.nama} - Kamar ${p.nomor_kamar}</option>`).join('')}</select></div>
                        <div class="col-12 col-md-2"><input type="month" id="bulan" class="form-control" required></div>
                        <div class="col-12 col-md-2"><input type="number" id="jumlah" class="form-control" placeholder="Jumlah" required></div>
                        <div class="col-12 col-md-2"><input type="date" id="tanggal_bayar" class="form-control" required></div>
                        <div class="col-12 col-md-2"><select id="metode" class="form-select"><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select></div>
                        <div class="col-12 col-md-1"><button type="submit" class="btn btn-primary w-100">Bayar</button></div>
                    </div>
                    <div class="row mt-2"><div class="col"><input type="text" id="keterangan" class="form-control" placeholder="Keterangan (opsional)"></div></div>
                </form>
            </div>
        </div>
        <div class="card shadow">
            <div class="card-header">Riwayat Pembayaran</div>
            <div class="card-body">
                <input type="month" id="filterBulan" class="form-control w-auto mb-3" style="max-width: 200px;">
                <div class="table-responsive">
                    <table class="table table-sm">
                        <thead class="table-dark"><tr><th>ID</th><th>Penyewa</th><th>Kamar</th><th>Bulan</th><th>Jumlah</th><th>Tgl Bayar</th><th>Metode</th><th>Aksi</th></tr></thead>
                        <tbody id="riwayatBody"></tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    document.getElementById('main-content').innerHTML = html;

    document.getElementById('id_penyewa').addEventListener('change', (e) => {
        const selected = e.target.options[e.target.selectedIndex];
        const harga = selected.getAttribute('data-harga');
        if (harga) document.getElementById('jumlah').value = harga;
    });
    document.getElementById('formPembayaran').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            id_penyewa: document.getElementById('id_penyewa').value,
            bulan: document.getElementById('bulan').value,
            jumlah: document.getElementById('jumlah').value,
            tanggal_bayar: document.getElementById('tanggal_bayar').value,
            metode: document.getElementById('metode').value,
            keterangan: document.getElementById('keterangan').value
        };
        await fetchAPI('/api/pembayaran', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        loadPage('pembayaran');
        showAlert('Pembayaran berhasil dicatat', 'success');
    });

    const filterBulan = document.getElementById('filterBulan');
    filterBulan.value = new Date().toISOString().slice(0, 7);
    filterBulan.addEventListener('change', () => refreshRiwayat(filterBulan.value));
    refreshRiwayat(filterBulan.value);

    async function refreshRiwayat(bulan) {
        let url = '/api/pembayaran';
        if (bulan) url += `?bulan=${bulan}`;
        const data = await fetchAPI(url);
        const tbody = document.getElementById('riwayatBody');
        tbody.innerHTML = '';
        data.forEach(b => {
            const row = `<tr>
                <td>${b.id}</td>
                <td>${b.nama_penyewa}</td>
                <td>${b.nomor_kamar}</td>
                <td>${b.bulan}</td>
                <td>Rp ${new Intl.NumberFormat('id-ID').format(b.jumlah)}</td>
                <td>${b.tanggal_bayar}</td>
                <td>${b.metode}</td>
                <td><button class="btn btn-sm btn-info" onclick="cetakStruk(${b.id})"><i class="fas fa-print"></i> Struk</button></td>
            </tr>`;
            tbody.innerHTML += row;
        });
    }
}

window.cetakStruk = (id) => {
    window.open(`/print/struk/${id}`, '_blank');
};

// ==================== LAPORAN BULANAN (SPA) ====================
function loadLaporan() {
    const html = `
        <div class="card shadow">
            <div class="card-header bg-info text-white">Laporan Pemasukan Bulanan</div>
            <div class="card-body">
                <div class="row mb-3">
                    <div class="col-md-4">
                        <label>Pilih Bulan</label>
                        <input type="month" id="bulanLaporan" class="form-control">
                    </div>
                    <div class="col-md-2 align-self-end">
                        <button class="btn btn-primary" id="btnTampilLaporan">Tampilkan</button>
                        <button class="btn btn-success" id="btnCetakLaporan">Cetak PDF</button>
                    </div>
                </div>
                <div id="laporanHasil">Silakan pilih bulan dan klik Tampilkan</div>
            </div>
        </div>
    `;
    document.getElementById('main-content').innerHTML = html;

    const bulanInput = document.getElementById('bulanLaporan');
    const hasilDiv = document.getElementById('laporanHasil');
    const now = new Date();
    bulanInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    async function tampilkanLaporan() {
        hasilDiv.innerHTML = '<div class="text-center"><i class="fas fa-spinner fa-spin"></i> Memuat data...</div>';
        const bulan = bulanInput.value;
        try {
            const res = await fetch(`/api/laporan/bulanan?bulan=${bulan}`);
            if (res.status === 401) { window.location.href = '/login'; return; }
            if (!res.ok) throw new Error(await res.text());
            const data = await res.json();
            const { total_pemasukan, details } = data;
            const [tahun, bln] = bulan.split('-');
            const namaBulan = new Date(tahun, bln - 1).toLocaleString('id-ID', { month: 'long', year: 'numeric' });
            let rows = '';
            if (details.length === 0) rows = '<tr><td colspan="6" class="text-center">Belum ada pembayaran pada bulan ini</td></tr>';
            else {
                details.forEach(d => {
                    rows += `<tr>
                        <td>${d.nomor_kamar}</td>
                        <td>${d.nama_penyewa}</td>
                        <td>${d.tanggal_bayar}</td>
                        <td>Rp ${new Intl.NumberFormat('id-ID').format(d.jumlah)}</td>
                        <td>${d.metode}</td>
                        <td>${d.bulan_sewa || '-'}</td>
                    </tr>`;
                });
            }
            hasilDiv.innerHTML = `
                <div class="alert alert-success text-center">
                    <h4>Total Pemasukan ${namaBulan}</h4>
                    <h2>Rp ${new Intl.NumberFormat('id-ID').format(total_pemasukan)}</h2>
                </div>
                <div class="table-responsive">
                    <table class="table table-bordered table-striped">
                        <thead class="table-dark">
                            <tr><th>No. Kamar</th><th>Nama Penyewa</th><th>Tgl Bayar</th><th>Jumlah</th><th>Metode</th><th>Bulan Sewa</th></tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            `;
        } catch (err) {
            hasilDiv.innerHTML = `<div class="alert alert-danger">Error: ${err.message}</div>`;
        }
    }

    document.getElementById('btnTampilLaporan').onclick = tampilkanLaporan;
    document.getElementById('btnCetakLaporan').onclick = () => {
        const printContent = hasilDiv.cloneNode(true);
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html><head><title>Laporan Pemasukan</title>
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet">
            <style>body{padding:20px;} @media print{button{display:none;}}</style>
            </head><body>${printContent.innerHTML}</body></html>
        `);
        printWindow.document.close();
        printWindow.print();
    };
    tampilkanLaporan();
}

// Muat halaman awal
loadPage('dashboard');