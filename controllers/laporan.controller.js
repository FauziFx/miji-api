const pool = require("../db/connect.js");
const sprintf = require("sprintf-js").sprintf;
const moment = require("moment-timezone");
moment.locale("id");

const getLaporanTransaksi = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = limit * (page - 1);

    const startDate = req.query.start_date || getCurrentDate();
    const endDate = req.query.end_date || getCurrentDate();
    const jenis_transaksi = req.query.jenis_transaksi || "umum";
    const id_toko = req.query.id_toko || 0;
    const mobile = req.query.mobile || "n";

    let filterTgl = "";
    let filterPagination = "";
    if (mobile == "n") {
      if (id_toko == 0) {
        filterTgl = `WHERE DATE(tanggal) BETWEEN ? AND ?`;
      } else {
        filterTgl = `WHERE DATE(tanggal) BETWEEN ? AND ? AND id_toko = ?`;
      }
    } else {
      filterPagination = `LIMIT ${limit} OFFSET ${offset}`;
    }

    const query = `SELECT DATE(tbl_transaksi.tanggal) AS tanggal, SUM(tbl_transaksi.total) AS total, 
                  JSON_ARRAYAGG(
                    JSON_OBJECT(
                                'id', tbl_transaksi.id, 
                                'waktu', SUBSTRING(cast(tbl_transaksi.tanggal AS time), 1, 5), 
                                'no_nota', tbl_transaksi.no_nota, 
                                'metode_pembayaran', tbl_transaksi.metode_pembayaran, 
                                'status', tbl_transaksi.status,
                                'total', tbl_transaksi.total, 
                                'jenis_transaksi', tbl_transaksi.jenis_transaksi,
                                'nama_toko', tbl_toko.nama_toko,
                                'id_toko', tbl_toko.id
                    )
                  ) AS transaksi
                  FROM tbl_transaksi 
                  JOIN tbl_toko ON tbl_toko.id = tbl_transaksi.id_toko
                  ${filterTgl}
                  GROUP BY DATE(tanggal)
                  ORDER BY DATE(tanggal) DESC
                  ${filterPagination}`;

    const [response] = await pool.query(query, [startDate, endDate, id_toko]);
    const [total_transaksi] = await getTotalTransaksi(
      startDate,
      endDate,
      id_toko,
    );

    const [rows] = await pool.query(
      `SELECT 
        DATE_FORMAT(t.tanggal, '%Y-%m-%d') as tgl, 
        tk.nama_toko, 
        SUM(t.total) as total_harian
     FROM tbl_transaksi t
     JOIN tbl_toko tk ON t.id_toko = tk.id
     WHERE DATE(t.tanggal) >= ? AND DATE(t.tanggal) <= ?
     GROUP BY tgl, tk.nama_toko
     ORDER BY tgl ASC`,
      [startDate, endDate],
    );

    // 2. Ambil semua list toko yang ada di database (untuk dataset)
    const [stores] = await pool.query(`SELECT nama_toko FROM tbl_toko`);

    // 3. Generate array tanggal lengkap dari start ke end
    const dateLabels = [];
    let curr = new Date(startDate);
    const last = new Date(endDate);
    while (curr <= last) {
      dateLabels.push(curr.toISOString().split("T")[0]);
      curr.setDate(curr.getDate() + 1);
    }

    // 4. Transformasi Data agar sinkron (The Normalizer)
    const finalDatasets = stores.map((store) => {
      const dataPoint = dateLabels.map((label) => {
        // Cari apakah di baris SQL ada data untuk toko X di tanggal Y
        const match = rows.find(
          (r) => r.tgl === label && r.nama_toko === store.nama_toko,
        );
        return match ? parseFloat(match.total_harian) : 0;
      });

      return {
        label: store.nama_toko,
        data: dataPoint,
      };
    });

    res.status(200).json({
      success: true,
      data_total: total_transaksi,
      data_chart: {
        labels: dateLabels,
        datasets: finalDatasets,
      },
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const getTotalTransaksi = async (start_date, end_date, id_toko) => {
  try {
    let filterToko = "";
    if (id_toko) {
      filterToko = ` AND id_toko = ${id_toko}`;
    }
    const query = `SELECT COUNT(tbl_transaksi.id) AS jumlah_transaksi, SUM(tbl_transaksi.total) AS total_transaksi
                    FROM tbl_transaksi
                    WHERE DATE(tanggal) BETWEEN ? AND ? ${filterToko}`;
    const [response] = await pool.query(query, [start_date, end_date]);
    return response;
  } catch (error) {
    next(error);
  }
};

const getLaporanTransaksiById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = `SELECT tbl_transaksi.no_nota, tbl_transaksi.tanggal, tbl_transaksi.total, tbl_transaksi.bayar, tbl_transaksi.kembalian, 
                    tbl_transaksi.jenis_transaksi, tbl_transaksi.metode_pembayaran, tbl_transaksi.status, tbl_toko.nama_toko,
                    JSON_ARRAYAGG(JSON_OBJECT(
                        'id_varian', tbl_transaksi_detail.id_varian,
                        'nama_produk', tbl_transaksi_detail.nama_produk,
                        'nama_varian', tbl_transaksi_detail.nama_varian,
                        'harga', tbl_transaksi_detail.harga,
                        'qty', tbl_transaksi_detail.qty,
                        'subtotal', tbl_transaksi_detail.subtotal,
                        'diskon', tbl_transaksi_detail.diskon
                    )) AS transaksi_detail
                    FROM tbl_transaksi
                    JOIN tbl_transaksi_detail ON tbl_transaksi_detail.id_transaksi = tbl_transaksi.id
                    JOIN tbl_toko ON tbl_toko.id = tbl_transaksi.id_toko
                    WHERE tbl_transaksi.id = ?`;
    const [[response]] = await pool.query(query, [id]);
    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const getLaporanRingkasan = async (req, res, next) => {
  try {
    const startDate = req.query.start_date || getCurrentDate();
    const endDate = req.query.end_date || getCurrentDate();

    // Ambil id_toko dari query params (bisa berupa string tunggal atau array)
    let idToko = req.query.id_toko;

    // Pastikan idToko menjadi array agar konsisten untuk query IN
    if (idToko && !Array.isArray(idToko)) {
      idToko = [idToko];
    }

    // Logic penambahan filter toko ke Query
    let filterToko = "";
    let queryParams = [startDate, endDate];

    if (idToko && idToko.length > 0) {
      filterToko = ` AND tbl_transaksi.id_toko IN (?) `;
      queryParams.push(idToko); // Masukkan array id_toko ke parameter
    }

    const query = `SELECT 
                    tbl_toko.nama_toko, 
                    SUM(tbl_transaksi.total) AS total 
                  FROM 
                    tbl_transaksi 
                  JOIN tbl_toko 
                    ON tbl_toko.id = tbl_transaksi.id_toko 
                  WHERE 
                    date(tbl_transaksi.tanggal) BETWEEN ? AND ? 
                    ${filterToko}
                  GROUP BY tbl_toko.nama_toko;`;

    const queryMetodePembayaran = `SELECT 
                                    metode_pembayaran, 
                                    SUM(total) AS total 
                                  FROM 
                                    tbl_transaksi 
                                  WHERE 
                                    DATE(tanggal) BETWEEN ? AND ? 
                                    ${filterToko}
                                  GROUP BY metode_pembayaran`;

    // Eksekusi query dengan parameter yang dinamis
    // Catatan: Jika Anda menggunakan mysql2/pool, format [?] untuk array otomatis ditangani
    const [resultPenjualan] = await pool.query(query, queryParams);
    const [resultMetodePembayaran] = await pool.query(
      queryMetodePembayaran,
      queryParams,
    );

    res.status(200).json({
      penjualan: resultPenjualan,
      metodePembayaran: resultMetodePembayaran,
      log: queryParams,
    });
  } catch (error) {
    next(error);
  }
};

// const getLaporanRingkasan = async (req, res, next) => {
//   try {
//     const startDate = req.query.start_date || getCurrentDate();
//     const endDate = req.query.end_date || getCurrentDate();

//     const queryTotalPenjualan = `SELECT SUM(total) AS totalPenjualan FROM tbl_transaksi WHERE DATE(tanggal) BETWEEN ? AND ? AND status = 'lunas'`;
//     const queryTotalMaGrup = `SELECT SUM(total) AS totalMaGrup FROM tbl_transaksi WHERE DATE(tanggal) BETWEEN ? AND ? AND jenis_transaksi='magrup'`;
//     const queryTotalRefund = `SELECT SUM(total) AS totalRefund FROM tbl_transaksi WHERE DATE(tanggal) BETWEEN ? AND ? AND status='refund'`;
//     const queryMetodePembayaran = `SELECT metode_pembayaran, SUM(total) AS total from tbl_transaksi where jenis_transaksi = 'umum' AND DATE(tanggal) BETWEEN ? AND ? GROUP by metode_pembayaran`;

//     const [[{ totalPenjualan }]] = await pool.query(queryTotalPenjualan, [
//       startDate,
//       endDate,
//     ]);
//     const [[{ totalMaGrup }]] = await pool.query(queryTotalMaGrup, [
//       startDate,
//       endDate,
//     ]);
//     const [[{ totalRefund }]] = await pool.query(queryTotalRefund, [
//       startDate,
//       endDate,
//     ]);
//     const [resultMetodePembayaran] = await pool.query(queryMetodePembayaran, [
//       startDate,
//       endDate,
//     ]);

//     var mapped = resultMetodePembayaran.map((item) => ({
//       [item.metode_pembayaran]: item.total,
//     }));
//     let listMetode = { tunai: 0, transfer: 0, qris: 0, edc: 0 };
//     var newObj = Object.assign(listMetode, ...mapped);

//     let TotalPenjualan = parseInt(totalPenjualan) || 0;
//     let TotalMaGrup = parseInt(totalMaGrup) || 0;
//     let TotalRefund = parseInt(totalRefund) || 0;
//     let Total = TotalPenjualan - TotalMaGrup + TotalRefund;

//     res.status(200).json({
//       totalPenjualan: TotalPenjualan,
//       totalMaGrup: TotalMaGrup,
//       totalRefund: TotalRefund,
//       total: Total,
//       tunai: newObj.tunai,
//       transfer: newObj.transfer,
//       qris: newObj.qris,
//       edc: newObj.edc,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

const getLaporanMaGrup = async (req, res, next) => {
  try {
    const startDate = req.query.start_date || getCurrentDate();
    const endDate = req.query.end_date || getCurrentDate();

    const query = `SELECT tbl_pelanggan.nama_pelanggan AS nama_pelanggan, SUM(tbl_transaksi_detail.qty) AS item_terjual, SUM(tbl_transaksi_detail.subtotal) AS total  FROM tbl_transaksi 
    LEFT JOIN tbl_pelanggan ON tbl_pelanggan.id = tbl_transaksi.id_pelanggan
    JOIN tbl_transaksi_detail ON tbl_transaksi_detail.id_transaksi = tbl_transaksi.id
    WHERE DATE(tbl_transaksi.tanggal) BETWEEN ? AND ? AND tbl_transaksi.jenis_transaksi = "magrup"  GROUP BY tbl_transaksi.id_pelanggan`;
    const [response] = await pool.query(query, [startDate, endDate]);

    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const getLaporanMaGrupById = async (req, res, next) => {
  try {
    const startDate = req.query.start_date || getCurrentDate();
    const endDate = req.query.end_date || getCurrentDate();
    const id = req.params.id_pelanggan;

    const query = `SELECT tbl_pelanggan.nama_pelanggan, SUM(tbl_transaksi.total) AS total FROM tbl_transaksi
    JOIN tbl_pelanggan ON tbl_transaksi.id_pelanggan = tbl_pelanggan.id
    WHERE Date(tbl_transaksi.tanggal) BETWEEN ? AND ?
    AND tbl_transaksi.id_pelanggan=?
    GROUP BY tbl_pelanggan.nama_pelanggan`;
    const [[response]] = await pool.query(query, [startDate, endDate, id]);

    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

function getCurrentDate() {
  const d = new Date();
  const yy = d.getFullYear();
  const mm = d.getMonth() + 1;
  const dd = d.getDate();
  const tanggal = yy + "-" + sprintf("%02s", mm) + "-" + sprintf("%02s", dd);
  return tanggal;
}

const getLaporanPos = async (req, res, next) => {
  try {
    const tanggal = req.query.tanggal || getCurrentDate();
    const id_toko = req.query.id_toko;
    const query = `SELECT tbl_transaksi_detail.nama_produk, tbl_transaksi_detail.nama_varian, tbl_transaksi_detail.qty FROM tbl_transaksi_detail
    JOIN tbl_transaksi ON tbl_transaksi_detail.id_transaksi = tbl_transaksi.id
    WHERE DATE(tbl_transaksi.tanggal) = ? AND tbl_transaksi.id_toko = ?`;
    const [response] = await pool.query(query, [tanggal, id_toko]);
    const total_item_terjual = response.reduce(
      (accum, item) => accum + item.qty,
      0,
    );

    // const queryTotalMaGrup = `SELECT IFNULL(SUM(total), 0) AS totalMaGrup FROM tbl_transaksi WHERE DATE(tanggal)  = ? AND jenis_transaksi='magrup'`;
    // const [[{ totalMaGrup }]] = await pool.query(queryTotalMaGrup, [tanggal]);

    res.status(200).json({
      success: true,
      data: {
        total_tunai: await getTotalPembayaran("tunai", tanggal, id_toko),
        total_transfer: await getTotalPembayaran("transfer", tanggal, id_toko),
        total_qris: await getTotalPembayaran("qris", tanggal, id_toko),
        total_edc: await getTotalPembayaran("edc", tanggal, id_toko),
        total_item_terjual: total_item_terjual,
        // total_magrup: totalMaGrup,
        item_terjual: response,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getTotalPembayaran = async (metode_pembayaran, tanggal, id_toko) => {
  try {
    const query = `SELECT IFNULL(SUM(total), 0) AS total 
                    FROM tbl_transaksi 
                    WHERE metode_pembayaran = ? AND DATE(tanggal) = ? AND id_toko = ?`;
    const [[response]] = await pool.query(query, [
      metode_pembayaran,
      tanggal,
      id_toko,
    ]);
    return response.total;
  } catch (error) {
    return error;
  }
};

const getLaporan = async (req, res, next) => {
  try {
    const startDate = req.query.start_date || getCurrentDate();
    const endDate = req.query.end_date || getCurrentDate();

    const query = `SELECT DATE(tanggal) AS tanggal, SUM(total) AS total FROM tbl_transaksi
    WHERE DATE(tanggal) BETWEEN ? AND ?
    AND jenis_transaksi='umum' GROUP BY DATE(tanggal)`;
    const [response] = await pool.query(query, [startDate, endDate]);

    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const getLaporanEceran = async (req, res, next) => {
  try {
    const startDate = req.query.start_date || getCurrentDate();
    const endDate = req.query.end_date || getCurrentDate();

    const query = `SELECT DATE(tanggal) as Tanggal, SUM(harga) AS Total FROM tbl_eceran
    WHERE DATE(tanggal) BETWEEN ? AND ?
    GROUP BY DATE(tanggal)`;
    const [response] = await pool.query(query, [startDate, endDate]);

    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

exports.getLaporanTransaksi = getLaporanTransaksi;
exports.getLaporanTransaksiById = getLaporanTransaksiById;
exports.getLaporanRingkasan = getLaporanRingkasan;
exports.getLaporanMaGrup = getLaporanMaGrup;
exports.getLaporanMaGrupById = getLaporanMaGrupById;
exports.getLaporanPos = getLaporanPos;
exports.getLaporan = getLaporan;
exports.getLaporanEceran = getLaporanEceran;
