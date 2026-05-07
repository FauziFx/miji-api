const pool = require("../db/connect.js");

const getTokoAll = async (req, res, next) => {
  try {
    const [response] = await pool.query(
      `SELECT id, nama_toko, nohp, alamat FROM tbl_toko`
    );
    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const getTokoById = async (req, res, next) => {
  try {
    const [[response]] = await pool.query(
      `SELECT id, nama_toko, nohp, alamat FROM tbl_toko WHERE id = ?`,
      [req.params.id_toko]
    );
    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const createDataToko = async (req, res, next) => {
  try {
    const { nama_toko, nohp, alamat } = req.body;
    await pool.query(
      "INSERT INTO tbl_toko (nama_toko, nohp, alamat) VALUES (?,?,?)",
      [nama_toko, nohp, alamat]
    );
    res.status(201).json({
      success: true,
      message: "Data Berhasil Disimpan!",
    });
  } catch (error) {
    next(error);
  }
};

const deleteDataToko = async (req, res, next) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM tbl_toko WHERE id = ?", [id]);
    res.status(200).json({
      success: true,
      message: "User berhasil dihapus!",
    });
  } catch (error) {
    next(error);
  }
};

const updateDataToko = async (req, res, next) => {
  const { id } = req.params;
  const { nama_toko, nohp, alamat } = req.body;

  try {
    await pool.query(
      "UPDATE tbl_toko SET nama_toko = ?, nohp = ?, alamat = ? WHERE id = ?",
      [nama_toko, nohp, alamat, id]
    );

    res.status(201).json({
      success: true,
      message: "Data berhasil disimpan!",
    });
  } catch (error) {
    next(error);
  }
};

exports.getTokoAll = getTokoAll;
exports.getTokoById = getTokoById;
exports.createDataToko = createDataToko;
exports.deleteDataToko = deleteDataToko;
exports.updateDataToko = updateDataToko;
