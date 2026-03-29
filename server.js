const express = require('express');
const app = express();
const PORT = 3002;

app.use(express.static('public'));

app.listen(PORT, () => {
  console.log(`Guitar running at http://localhost:${PORT}`);
});
