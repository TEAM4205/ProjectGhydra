// Runner mínimo de WASI preview1: stdout/stderr van al mensaje {out, text}; no hay sistema de archivos ni stdin.
const ctx = self as unknown as { postMessage: (m: unknown) => void; onmessage: ((e: MessageEvent) => void) | null }
class Exit { constructor(readonly code: number) {} }
const ENOENT = 44, EBADF = 8, ENOSYS = 52, ESPIPE = 70

ctx.onmessage = async (e: MessageEvent<Uint8Array>) => {
  const enc = new TextDecoder()
  const pend: Record<number, string> = { 1: '', 2: '' }
  // Salida por líneas; lo que quede sin salto de línea se envía al terminar
  const emit = (fd: number, text: string, flush = false) => {
    pend[fd] += text
    const cut = flush ? pend[fd].length : pend[fd].lastIndexOf('\n') + 1
    if (cut > 0) { ctx.postMessage({ out: fd, text: pend[fd].slice(0, cut) }); pend[fd] = pend[fd].slice(cut) }
  }
  let mem: WebAssembly.Memory
  const dv = () => new DataView(mem.buffer)
  const t0 = performance.now()
  const wasi: Record<string, (...a: never[]) => number | void> = {
    args_sizes_get: (argc: number, size: number) => { dv().setUint32(argc, 0, true); dv().setUint32(size, 0, true); return 0 },
    args_get: () => 0,
    environ_sizes_get: (n: number, size: number) => { dv().setUint32(n, 0, true); dv().setUint32(size, 0, true); return 0 },
    environ_get: () => 0,
    clock_time_get: (id: number, _p: bigint, out: number) => { dv().setBigUint64(out, BigInt(Math.round((id === 0 ? Date.now() * 1e6 : (performance.now() - t0) * 1e6))), true); return 0 },
    clock_res_get: (_id: number, out: number) => { dv().setBigUint64(out, 1000n, true); return 0 },
    fd_write: (fd: number, iovs: number, n: number, written: number) => {
      if (fd !== 1 && fd !== 2) return EBADF
      let total = 0
      for (let i = 0; i < n; i++) {
        const ptr = dv().getUint32(iovs + i * 8, true), len = dv().getUint32(iovs + i * 8 + 4, true)
        emit(fd, enc.decode(new Uint8Array(mem.buffer, ptr, len), { stream: true }))
        total += len
      }
      dv().setUint32(written, total, true)
      return 0
    },
    fd_read: (_fd: number, _iovs: number, _n: number, nread: number) => { dv().setUint32(nread, 0, true); return 0 }, // stdin vacío
    fd_close: () => 0,
    fd_seek: () => ESPIPE,
    fd_fdstat_get: (fd: number, out: number) => { if (fd > 2) return EBADF; const v = dv(); v.setUint8(out, 2); v.setUint16(out + 2, 0, true); v.setBigUint64(out + 8, 0x1ffn, true); v.setBigUint64(out + 16, 0n, true); return 0 }, // 2 = dispositivo de caracteres
    fd_fdstat_set_flags: () => 0,
    fd_prestat_get: () => EBADF,
    fd_prestat_dir_name: () => EBADF,
    path_open: () => ENOENT,
    poll_oneoff: () => ENOSYS,
    sched_yield: () => 0,
    random_get: (ptr: number, len: number) => { for (let o = 0; o < len; o += 65536) crypto.getRandomValues(new Uint8Array(mem.buffer, ptr + o, Math.min(65536, len - o))); return 0 },
    proc_exit: (code: number) => { throw new Exit(code) },
  }
  try {
    const module = await WebAssembly.compile(e.data as BufferSource)
    // lo que el programa importe y no esté arriba devuelve ENOSYS
    const imports = Object.fromEntries(WebAssembly.Module.imports(module).filter((i) => i.module === 'wasi_snapshot_preview1').map((i) => [i.name, wasi[i.name] ?? (() => ENOSYS)]))
    const inst = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: imports as WebAssembly.ModuleImports })
    mem = inst.exports.memory as WebAssembly.Memory
    let code = 0
    try { (inst.exports._start as () => void)() } catch (err) { if (err instanceof Exit) code = err.code; else throw err }
    emit(1, '', true); emit(2, '', true)
    ctx.postMessage({ exit: code })
  } catch (err) {
    emit(1, '', true); emit(2, '', true)
    ctx.postMessage({ exit: -1, error: String(err) })
  }
}
