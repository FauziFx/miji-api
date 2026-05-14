const express = require("express");
const expressListRoutes = require("express-list-routes");
const { login, authToken } = require("../controllers/auth.controller.js");
const {
  getKategori,
  createKategori,
  updateKategori,
  deleteKategori,
  getKategoriById,
} = require("../controllers/kategori.controller.js");
const {
  getDiskon,
  createDiskon,
  updateDiskon,
  deleteDiskon,
  getDiskonById,
} = require("../controllers/diskon.controller.js");
const {
  createProduk,
  getProduk,
  getProdukById,
  deleteProduk,
  updateProduk,
  deleteProdukVarian,
  getProdukTrackStok,
  getCountProduk,
  getVarianByKode,
} = require("../controllers/produk.controller.js");
const {
  createPenyesuaian,
  getPenyesuaian,
} = require("../controllers/penyesuaian.controller.js");
const {
  createTransaksi,
  updateTransaksi,
  getCountTransaksi,
} = require("../controllers/transaksi.controller.js");
const {
  getLaporanTransaksi,
  getLaporanTransaksiById,
  getLaporanRingkasan,
  getLaporanPos,
  getLaporan,
} = require("../controllers/laporan.controller.js");
const {
  getUser,
  createUser,
  deleteUser,
  updateUser,
  changePassword,
} = require("../controllers/user.controller.js");
const {
  getTokoAll,
  createDataToko,
  deleteDataToko,
  updateDataToko,
  getTokoById,
} = require("../controllers/toko.controller.js");

const router = express.Router();

// Auth
router.route("/login").post(login);
router.use(authToken);

// Route Toko
router.route("/toko").get(getTokoAll).post(createDataToko);
router.route("/toko/:id_toko").get(getTokoById);
router.route("/toko/:id").delete(deleteDataToko).put(updateDataToko);

// Kategori Router
router.route("/kategori").get(getKategori).post(createKategori);
router
  .route("/kategori/:id")
  .get(getKategoriById)
  .put(updateKategori)
  .delete(deleteKategori);

// Router Diskon
router.route("/diskon").get(getDiskon).post(createDiskon);
router
  .route("/diskon/:id")
  .get(getDiskonById)
  .put(updateDiskon)
  .delete(deleteDiskon);

// Produk Router
router.route("/produk").post(createProduk).get(getProduk);
router.route("/produk/count").get(getCountProduk);
router.route("/produk/track").get(getProdukTrackStok);
router.route("/produk/varian").delete(deleteProdukVarian);
router.route("/produk/varian/:kode").get(getVarianByKode);
router
  .route("/produk/:id")
  .get(getProdukById)
  .delete(deleteProduk)
  .put(updateProduk);

// Penyesuaian Stok / Stok Adjustment Router
router.route("/penyesuaian").post(createPenyesuaian).get(getPenyesuaian);

// Transaksi & Refund Route (Refund Set -(total), -(qty), -(subtotal), status: "refund")
router.route("/transaksi").post(createTransaksi);
router.route("/transaksi/:id").put(updateTransaksi);
router.route("/transaksi/count").get(getCountTransaksi);

// Laporan Router
router.route("/laporan").get(getLaporan);
router.route("/laporan/transaksi").get(getLaporanTransaksi);
router.route("/laporan/transaksi/:id").get(getLaporanTransaksiById);
router.route("/laporan/ringkasan").get(getLaporanRingkasan);
router.route("/laporan/pos").get(getLaporanPos);

// Users
router.route("/user").get(getUser).post(createUser);
router.route("/user/:id").delete(deleteUser).put(updateUser);
router.route("/change_password/:id").put(changePassword);

// Error
const Error404 = (req, res) => {
  res.status(404).json({
    error: 404,
    message: "Not Found",
  });
};
router.route("*").get(Error404).post(Error404);
if (process.env.NODE_ENV === "DEVELOPMENT") {
  expressListRoutes(router);
}

module.exports = router;
