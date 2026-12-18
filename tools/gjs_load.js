// Pemuat untuk gjs (tanpa node): memuat berkas js/ lalu menjalankan skrip uji. Pemakaian: gjs tools/gjs_load.js tools/uji.js
const { GLib } = imports.gi;
const read = (p) => new TextDecoder().decode(GLib.file_get_contents(p)[1]);
const base = GLib.path_get_dirname(GLib.path_get_dirname(imports.system.programInvocationName.startsWith('/') ? imports.system.programInvocationName : GLib.get_current_dir() + '/' + imports.system.programInvocationName));
const files = ['js/config.js', 'js/algorithms.js'].map((f) => read(base + '/' + f)).join('\n');
const user = read(ARGV[0].startsWith('/') ? ARGV[0] : GLib.get_current_dir() + '/' + ARGV[0]);
new Function('print', files + '\n' + user)(print);
