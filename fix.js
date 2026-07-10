const fs = require('fs');
const glob = require('fs').readdirSync('src/controllers').filter(f => f.endsWith('.ts'));

for (const file of glob) {
  let content = fs.readFileSync('src/controllers/' + file, 'utf8');
  // Reverse the broken PowerShell replace where it wrote `(req.params. as string)`
  content = content.replace(/\(req\.params\.\s+as\s+string\)/g, 'req.params.id');
  // I need to be more careful. Let's look for known missing IDs
  // Actually, I can just replace `(req.params. as string)` with `req.params.id as string` since most were `id`.
  // Wait, let's look at what the original file was.
  
  fs.writeFileSync('src/controllers/' + file, content);
}
