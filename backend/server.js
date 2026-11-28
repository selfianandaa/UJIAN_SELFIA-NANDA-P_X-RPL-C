const cors = require('cors');
const express = require('express');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3000;

// ==========================================
// FUNGSI VALIDASI TANGGAL
// ==========================================

function normalizeDate(date) {
    if (!date || typeof date !== 'string') {
        return null;
    }

    const pola = /^(\d{4})[-/](\d{2})[-/](\d{2})$/;
    const cocok = date.trim().match(pola);

    if (!cocok) {
        return null;
    }

    const tahun = Number(cocok[1]);
    const bulan = Number(cocok[2]);
    const hari = Number(cocok[3]);

    const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));

    if (
        tanggal.getUTCFullYear() !== tahun ||
        tanggal.getUTCMonth() !== bulan - 1 ||
        tanggal.getUTCDate() !== hari
    ) {
        return null;
    }

    return `${cocok[1]}-${cocok[2]}-${cocok[3]}`;
}

function validDate(date) {
    return normalizeDate(date) !== null;
}

const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

const validId = (id) => {
    return (
        Number.isSafeInteger(Number(id)) &&
        Number(id) > 0
    );
};

// ==========================================
// LOG REQUEST
// ==========================================

app.use((req, res, next) => {
    console.log('=== ADA REQUEST MASUK ===');
    console.log('Method:', req.method, '| URL:', req.url);
    next();
});

// ==========================================
// DATA ALAT
// ==========================================

// MENAMPILKAN SEMUA ALAT

app.get('/api/alat', asyncHandler(async (req, res) => {
    const result = await pool.query(`
        SELECT
            a.id_alat,
            a.id_kategori,
            k.nama_kategori,
            a.nama_alat,
            a.kondisi,
            a.stok,
            a.lokasi
        FROM alat a
        LEFT JOIN kategori_alat k
            ON a.id_kategori = k.id_kategori
        ORDER BY a.id_alat ASC
    `);

    res.status(200).json(result.rows);
}));

// MENAMPILKAN ALAT BERDASARKAN ID

app.get('/api/alat/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;

    if (!validId(id)) {
        return res.status(400).json({
            message: 'ID alat tidak valid'
        });
    }

    const result = await pool.query(`
        SELECT
            a.id_alat,
            a.id_kategori,
            a.nama_alat,
            a.kondisi,
            a.stok,
            a.lokasi,
            k.nama_kategori
        FROM alat a
        LEFT JOIN kategori_alat k
            ON a.id_kategori = k.id_kategori
        WHERE a.id_alat = $1
    `, [Number(id)]);

    if (result.rows.length === 0) {
        return res.status(404).json({
            message: 'Alat tidak ditemukan'
        });
    }

    res.status(200).json(result.rows[0]);
}));

// MENAMBAHKAN ALAT

app.post('/api/alat', asyncHandler(async (req, res) => {
    const {
        id_kategori,
        nama_alat,
        kondisi,
        stok,
        lokasi
    } = req.body;

    const stokAlat = stok === undefined ? 0 : Number(stok);

    if (typeof nama_alat !== 'string' || !nama_alat.trim()) {
        return res.status(400).json({
            message: 'Nama alat wajib diisi'
        });
    }

    if (!Number.isSafeInteger(stokAlat) || stokAlat < 0) {
        return res.status(400).json({
            message: 'Stok harus berupa bilangan bulat minimal 0'
        });
    }

    if (id_kategori != null && !validId(id_kategori)) {
        return res.status(400).json({
            message: 'ID kategori tidak valid'
        });
    }

    const result = await pool.query(
        `INSERT INTO alat
        (id_kategori, nama_alat, kondisi, stok, lokasi)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *`,
        [
            id_kategori ?? null,
            nama_alat.trim(),
            kondisi || 'Baik',
            stokAlat,
            lokasi || null
        ]
    );

    res.status(201).json({
        message: 'Alat berhasil ditambahkan',
        data: result.rows[0]
    });
}));

// EDIT ALAT

app.put('/api/alat/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;

    const {
        id_kategori,
        nama_alat,
        kondisi,
        stok,
        lokasi
    } = req.body;

    if (!validId(id)) {
        return res.status(400).json({
            message: 'ID alat tidak valid'
        });
    }

    if (typeof nama_alat !== 'string' || !nama_alat.trim()) {
        return res.status(400).json({
            message: 'Nama alat wajib diisi'
        });
    }

    const stokAlat = Number(stok);

    if (!Number.isSafeInteger(stokAlat) || stokAlat < 0) {
        return res.status(400).json({
            message: 'Stok tidak valid'
        });
    }

    if (id_kategori != null && !validId(id_kategori)) {
        return res.status(400).json({
            message: 'ID kategori tidak valid'
        });
    }

    const result = await pool.query(
        `UPDATE alat
         SET id_kategori = $1,
             nama_alat = $2,
             kondisi = $3,
             stok = $4,
             lokasi = $5
         WHERE id_alat = $6
         RETURNING *`,
        [
            id_kategori ?? null,
            nama_alat.trim(),
            kondisi || 'Baik',
            stokAlat,
            lokasi || null,
            Number(id)
        ]
    );

    if (result.rows.length === 0) {
        return res.status(404).json({
            message: 'Alat tidak ditemukan'
        });
    }

    res.status(200).json({
        message: 'Alat berhasil diperbarui',
        data: result.rows[0]
    });
}));

// HAPUS ALAT

app.delete('/api/alat/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;

    if (!validId(id)) {
        return res.status(400).json({
            message: 'ID alat tidak valid'
        });
    }

    const cekAlat = await pool.query(
        'SELECT id_alat FROM alat WHERE id_alat = $1',
        [Number(id)]
    );

    if (cekAlat.rows.length === 0) {
        return res.status(404).json({
            message: 'Alat tidak ditemukan'
        });
    }

    const cekPeminjaman = await pool.query(
        `SELECT id_peminjaman
         FROM peminjaman
         WHERE id_alat = $1
         LIMIT 1`,
        [Number(id)]
    );

    if (cekPeminjaman.rows.length > 0) {
        return res.status(409).json({
            message: 'Alat tidak bisa dihapus karena memiliki riwayat peminjaman.'
        });
    }

    const result = await pool.query(
        'DELETE FROM alat WHERE id_alat = $1 RETURNING *',
        [Number(id)]
    );

    res.status(200).json({
        message: 'Alat berhasil dihapus',
        data: result.rows[0]
    });
}));

// ==========================================
// DATA KATEGORI ALAT
// Mendukung /api/kategori dan /api/kategori-alat
// ==========================================

// MENAMPILKAN SEMUA KATEGORI

app.get(
    ['/api/kategori', '/api/kategori-alat'],
    asyncHandler(async (req, res) => {
        const result = await pool.query(`
            SELECT
                id_kategori,
                nama_kategori,
                deskripsi
            FROM kategori_alat
            ORDER BY id_kategori ASC
        `);

        res.status(200).json(result.rows);
    })
);

// MENAMPILKAN KATEGORI BERDASARKAN ID

app.get(
    ['/api/kategori/:id', '/api/kategori-alat/:id'],
    asyncHandler(async (req, res) => {
        const id = req.params.id;

        if (!validId(id)) {
            return res.status(400).json({
                message: 'ID kategori tidak valid'
            });
        }

        const result = await pool.query(
            `SELECT * FROM kategori_alat
             WHERE id_kategori = $1`,
            [Number(id)]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Kategori tidak ditemukan'
            });
        }

        res.status(200).json(result.rows[0]);
    })
);

// MENAMBAHKAN KATEGORI

app.post(
    ['/api/kategori', '/api/kategori-alat'],
    asyncHandler(async (req, res) => {
        const { nama_kategori, deskripsi } = req.body;

        if (
            typeof nama_kategori !== 'string' ||
            !nama_kategori.trim()
        ) {
            return res.status(400).json({
                message: 'Nama kategori wajib diisi'
            });
        }

        const result = await pool.query(
            `INSERT INTO kategori_alat
            (nama_kategori, deskripsi)
            VALUES ($1, $2)
            RETURNING *`,
            [
                nama_kategori.trim(),
                deskripsi || null
            ]
        );

        res.status(201).json({
            message: 'Kategori berhasil ditambahkan',
            data: result.rows[0]
        });
    })
);

// EDIT KATEGORI

app.put(
    ['/api/kategori/:id', '/api/kategori-alat/:id'],
    asyncHandler(async (req, res) => {
        const id = req.params.id;
        const { nama_kategori, deskripsi } = req.body;

        if (!validId(id)) {
            return res.status(400).json({
                message: 'ID kategori tidak valid'
            });
        }

        if (
            typeof nama_kategori !== 'string' ||
            !nama_kategori.trim()
        ) {
            return res.status(400).json({
                message: 'Nama kategori wajib diisi'
            });
        }

        const result = await pool.query(
            `UPDATE kategori_alat
             SET nama_kategori = $1,
                 deskripsi = $2
             WHERE id_kategori = $3
             RETURNING *`,
            [
                nama_kategori.trim(),
                deskripsi || null,
                Number(id)
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Kategori tidak ditemukan'
            });
        }

        res.status(200).json({
            message: 'Kategori berhasil diperbarui',
            data: result.rows[0]
        });
    })
);

// HAPUS KATEGORI

app.delete(
    ['/api/kategori/:id', '/api/kategori-alat/:id'],
    asyncHandler(async (req, res) => {
        const id = req.params.id;

        if (!validId(id)) {
            return res.status(400).json({
                message: 'ID kategori tidak valid'
            });
        }

        const cekKategori = await pool.query(
            `SELECT id_alat
             FROM alat
             WHERE id_kategori = $1
             LIMIT 1`,
            [Number(id)]
        );

        if (cekKategori.rows.length > 0) {
            return res.status(409).json({
                message: 'Kategori tidak bisa dihapus karena masih digunakan oleh data alat.'
            });
        }

        const result = await pool.query(
            `DELETE FROM kategori_alat
             WHERE id_kategori = $1
             RETURNING *`,
            [Number(id)]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Kategori tidak ditemukan'
            });
        }

        res.status(200).json({
            message: 'Kategori berhasil dihapus',
            data: result.rows[0]
        });
    })
);

// ==========================================
// DATA PEMINJAMAN
// ==========================================

// MENAMPILKAN SEMUA PEMINJAMAN

app.get('/api/peminjaman', asyncHandler(async (req, res) => {
    const result = await pool.query(`
        SELECT p.*, a.nama_alat
        FROM peminjaman p
        LEFT JOIN alat a ON p.id_alat = a.id_alat
        ORDER BY p.id_peminjaman ASC
    `);

    res.status(200).json({
        message: 'Data peminjaman berhasil ditampilkan',
        data: result.rows
    });
}));

// MENAMPILKAN PEMINJAMAN BERDASARKAN ID

app.get('/api/peminjaman/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;

    if (!validId(id)) {
        return res.status(400).json({
            message: 'ID peminjaman tidak valid'
        });
    }

    const result = await pool.query(`
        SELECT p.*, a.nama_alat
        FROM peminjaman p
        LEFT JOIN alat a ON p.id_alat = a.id_alat
        WHERE p.id_peminjaman = $1
    `, [Number(id)]);

    if (result.rows.length === 0) {
        return res.status(404).json({
            message: 'Peminjaman tidak ditemukan'
        });
    }

    res.status(200).json({
        message: 'Data peminjaman berhasil ditampilkan',
        data: result.rows[0]
    });
}));

// ==========================================
// POST MENAMBAHKAN PEMINJAMAN
// ==========================================

app.post('/api/peminjaman', asyncHandler(async (req, res) => {
    const {
        id_alat,
        nama_peminjam,
        kelas,
        tanggal_pinjam,
        tanggal_kembali,
        jumlah,
        status
    } = req.body;

    if (!validId(id_alat)) {
        return res.status(400).json({
            message: 'ID alat tidak valid'
        });
    }

    if (
        typeof nama_peminjam !== 'string' ||
        !nama_peminjam.trim()
    ) {
        return res.status(400).json({
            message: 'Nama peminjam wajib diisi'
        });
    }

    if (typeof kelas !== 'string' || !kelas.trim()) {
        return res.status(400).json({
            message: 'Kelas wajib diisi'
        });
    }

    const statusPinjam = status || 'Dipinjam';

    if (!['Dipinjam', 'Dikembalikan', 'Terlambat'].includes(statusPinjam)) {
        return res.status(400).json({
            message: 'Status peminjaman tidak valid'
        });
    }

    // VALIDASI TANGGAL PINJAM

    const tanggalPinjam = normalizeDate(tanggal_pinjam);

    if (!tanggalPinjam) {
        return res.status(400).json({
            message: 'Format tanggal pinjam tidak valid'
        });
    }

    // TANGGAL KEMBALI OTOMATIS NULL JIKA DIPINJAM

    let tanggalKembali = null;

    if (statusPinjam !== 'Dipinjam' && tanggal_kembali) {
        tanggalKembali = normalizeDate(tanggal_kembali);

        if (!tanggalKembali) {
            return res.status(400).json({
                message: 'Format tanggal kembali tidak valid'
            });
        }
    }

    if (tanggalKembali && tanggalKembali < tanggalPinjam) {
        return res.status(400).json({
            message: 'Tanggal kembali tidak boleh sebelum tanggal pinjam'
        });
    }

    const jumlahAlat = Number(jumlah);

    if (!Number.isSafeInteger(jumlahAlat) || jumlahAlat <= 0) {
        return res.status(400).json({
            message: 'Jumlah harus lebih dari 0'
        });
    }

    const result = await pool.query(
        `INSERT INTO peminjaman
        (
            id_alat,
            nama_peminjam,
            kelas,
            tanggal_pinjam,
            tanggal_kembali,
            jumlah,
            status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
            Number(id_alat),
            nama_peminjam.trim(),
            kelas.trim(),
            tanggalPinjam,
            tanggalKembali,
            jumlahAlat,
            statusPinjam
        ]
    );

    res.status(201).json({
        message: 'Data peminjaman berhasil ditambahkan',
        data: result.rows[0]
    });
}));

// ==========================================
// PUT EDIT PEMINJAMAN
// ==========================================

app.put('/api/peminjaman/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;

    const {
        id_alat,
        nama_peminjam,
        kelas,
        jumlah,
        tanggal_pinjam,
        tanggal_kembali,
        status
    } = req.body;

    if (!validId(id)) {
        return res.status(400).json({
            message: 'ID peminjaman tidak valid'
        });
    }

    if (!validId(id_alat)) {
        return res.status(400).json({
            message: 'ID alat tidak valid'
        });
    }

    if (
        typeof nama_peminjam !== 'string' ||
        !nama_peminjam.trim()
    ) {
        return res.status(400).json({
            message: 'Nama peminjam wajib diisi'
        });
    }

    if (typeof kelas !== 'string' || !kelas.trim()) {
        return res.status(400).json({
            message: 'Kelas wajib diisi'
        });
    }

    const jumlahAlat = Number(jumlah);

    if (!Number.isSafeInteger(jumlahAlat) || jumlahAlat <= 0) {
        return res.status(400).json({
            message: 'Jumlah alat harus lebih dari 0'
        });
    }

    const statusPinjam = status || 'Dipinjam';

    if (!['Dipinjam', 'Dikembalikan', 'Terlambat'].includes(statusPinjam)) {
        return res.status(400).json({
            message: 'Status peminjaman tidak valid'
        });
    }

    // VALIDASI TANGGAL PINJAM

    const tanggalPinjam = normalizeDate(tanggal_pinjam);

    if (!tanggalPinjam) {
        return res.status(400).json({
            message: 'Format tanggal pinjam tidak valid'
        });
    }

    // JIKA STATUS DIPINJAM, TANGGAL KEMBALI SELALU NULL

    let tanggalKembali = null;

    if (statusPinjam !== 'Dipinjam' && tanggal_kembali) {
        tanggalKembali = normalizeDate(tanggal_kembali);

        if (!tanggalKembali) {
            return res.status(400).json({
                message: 'Format tanggal kembali tidak valid'
            });
        }
    }

    if (tanggalKembali && tanggalKembali < tanggalPinjam) {
        return res.status(400).json({
            message: 'Tanggal kembali tidak boleh sebelum tanggal pinjam'
        });
    }

    const result = await pool.query(
        `UPDATE peminjaman
         SET id_alat = $1,
             nama_peminjam = $2,
             kelas = $3,
             jumlah = $4,
             tanggal_pinjam = $5,
             tanggal_kembali = $6,
             status = $7
         WHERE id_peminjaman = $8
         RETURNING *`,
        [
            Number(id_alat),
            nama_peminjam.trim(),
            kelas.trim(),
            jumlahAlat,
            tanggalPinjam,
            tanggalKembali,
            statusPinjam,
            Number(id)
        ]
    );

    if (result.rows.length === 0) {
        return res.status(404).json({
            message: 'Peminjaman tidak ditemukan'
        });
    }

    res.status(200).json({
        message: 'Peminjaman berhasil diperbarui',
        data: result.rows[0]
    });
}));

// ==========================================
// DELETE PEMINJAMAN
// ==========================================

app.delete('/api/peminjaman/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;

    if (!validId(id)) {
        return res.status(400).json({
            message: 'ID peminjaman tidak valid'
        });
    }

    const result = await pool.query(
        `DELETE FROM peminjaman
         WHERE id_peminjaman = $1
         RETURNING *`,
        [Number(id)]
    );

    if (result.rows.length === 0) {
        return res.status(404).json({
            message: 'Peminjaman tidak ditemukan'
        });
    }

    res.status(200).json({
        message: 'Peminjaman berhasil dihapus',
        data: result.rows[0]
    });
}));

// ==========================================
// ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {
    console.error('ERROR SERVER:', error);

    if (res.headersSent) {
        return next(error);
    }

    res.status(500).json({
        message: 'Terjadi kesalahan pada server',
        error: error.message
    });
});

// ==========================================
// MENJALANKAN SERVER
// ==========================================

app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});