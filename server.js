const express = require('express');
const sql = require('mssql');

const app = express();
const PORT = process.env.PORT || 3000;

const config = {
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: true,
    trustServerCertificate: false
  }
};

app.get('/', async (req, res) => {
  try {
    const pool = await sql.connect(config);

    const cheapestRes = await pool.request().query(`
      SELECT TOP 1 PartCode, Name, SKU, Price, Note
      FROM Details
      ORDER BY Price ASC
    `);

    const suppliersRes = await pool.request().query(`
      SELECT VendorCode, Name, Address, Phone FROM Suppliers ORDER BY VendorCode
    `);

    const detailsRes = await pool.request().query(`
      SELECT PartCode, Name, SKU, Price, Note FROM Details ORDER BY PartCode
    `);

    const deliveriesRes = await pool.request().query(`
      SELECT
        d.DeliveryCode,
        s.Name AS SupplierName,
        p.Name AS PartName,
        p.SKU,
        d.Quantity,
        p.Price AS UnitPrice,
        (d.Quantity * p.Price) AS TotalCost,
        CONVERT(VARCHAR(10), d.DeliveryDate, 120) AS DeliveryDate
      FROM Delivery d
      JOIN Suppliers s ON d.SupplierCode = s.VendorCode
      JOIN Details p ON d.PartCode = p.PartCode
      ORDER BY d.DeliveryDate DESC
    `);

    const cheapest = cheapestRes.recordset[0];

    const renderTable = (rows) => {
      if (!rows.length) return '<p>No records</p>';
      const cols = Object.keys(rows[0]);
      return `
        <table>
          <thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${r[c] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      `;
    };

    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>Spare Parts Company — Azure SQL</title>
        <style>
          body { font-family: Segoe UI, Arial, sans-serif; margin: 32px; background: #f5f7fa; color: #1f2937; }
          h1 { color: #0f172a; }
          h2 { margin-top: 28px; color: #1e3a8a; }
          .card { background: #ecfdf5; border-left: 5px solid #10b981; padding: 14px 18px; border-radius: 6px; margin-bottom: 24px; }
          table { width: 100%; border-collapse: collapse; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
          th, td { padding: 10px 12px; border: 1px solid #e5e7eb; text-align: left; font-size: 14px; }
          th { background: #1e3a8a; color: #fff; }
          tr:nth-child(even) { background: #f9fafb; }
        </style>
      </head>
      <body>
        <h1>Spare Parts Company (Variant 8 — Azure SQL)</h1>
        <div class="card">
          <strong>Lowest-Priced Spare Part Query Result:</strong><br/>
          ${cheapest ? `${cheapest.Name} (${cheapest.SKU}) — <b>${cheapest.Price} UAH</b> (${cheapest.Note})` : 'N/A'}
        </div>
        <h2>Suppliers</h2>
        ${renderTable(suppliersRes.recordset)}
        <h2>Details (Spare Parts Catalog)</h2>
        ${renderTable(detailsRes.recordset)}
        <h2>Delivery History</h2>
        ${renderTable(deliveriesRes.recordset)}
      </body>
      </html>
    `);
  } catch (err) {
    res.status(500).send(`<pre>Database error:\n${err.message}</pre>`);
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
