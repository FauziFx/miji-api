const pool = require("../db/connect.js");

const getDiskon = async (req, res, next) => {
  try {
    const search = req.query.search || "";
    const order = req.query.order || "ASC";
    let filterSearch = "";
    if (search != "") {
      filterSearch = `WHERE nama LIKE '%${search}%'`;
    }

    const query = `SELECT id, nama as nama_diskon, diskon FROM tbl_diskon ${filterSearch}`;
    // const query = `SELECT IFNULL(tbl_kategori.id, 0) AS id, IFNULL(tbl_kategori.nama_kategori, "Uncategorized") AS nama_kategori, COUNT(tbl_produk.id) AS produk
    //                 FROM tbl_kategori
    //                 LEFT JOIN tbl_produk ON tbl_produk.id_kategori = tbl_kategori.id
    //                 ${filterSearch}
    //                 GROUP BY tbl_kategori.id, tbl_kategori.nama_kategori
    //                 ORDER BY tbl_kategori.id ${order}`;
    const [response] = await pool.query(query);
    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
};

const getDiskonById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = `SELECT id, nama as nama_diskon, diskon FROM tbl_diskon WHERE id = ?`;
    const [response] = await pool.query(query, [id]);
    res.status(200).json({
      success: true,
      data: response[0],
    });
  } catch (error) {
    next(error);
  }
};

const createDiskon = async (req, res, next) => {
  try {
    const { nama_diskon, diskon } = req.body;
    const query = "INSERT INTO tbl_diskon (nama, diskon) VALUES (?,?)";
    const response = await pool.query(query, [nama_diskon, diskon]);
    res.status(201).json({
      success: true,
      message: "Data berhasil disimpan!",
      response: response,
    });
  } catch (error) {
    next(error);
  }
};

const updateDiskon = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nama_diskon, diskon } = req.body;
    const query = "UPDATE tbl_diskon SET nama = ?, diskon = ? WHERE id = ?";
    const response = await pool.query(query, [nama_diskon, diskon, id]);
    res.status(201).json({
      success: true,
      message: "Data berhasil disimpan!",
    });
  } catch (error) {
    next(error);
  }
};

const deleteDiskon = async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = "DELETE FROM tbl_diskon WHERE id = ?";
    const response = await pool.query(query, [id]);
    res.json({
      success: true,
      message: "Data berhasil dihapus!",
    });
  } catch (error) {
    next(error);
  }
};

exports.getDiskon = getDiskon;
exports.getDiskonById = getDiskonById;
exports.createDiskon = createDiskon;
exports.updateDiskon = updateDiskon;
exports.deleteDiskon = deleteDiskon;
