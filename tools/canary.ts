// A deliberately unsafe file. Semgrep must report it, or a "0 findings" result means nothing.
import express from 'express';
const app = express();
app.get('/x', (req, res) => {
  eval(req.query.code as string);
  res.send('<h1>' + req.query.name + '</h1>');
});
