/**
 * portCheck.ts — Port-Verfügbarkeit prüfen
 *
 * Testet ob ein TCP-Port frei ist und sucht ggf. den nächsten freien Port.
 * Reine Node.js-Logik (kein Electron) — vollständig testbar.
 */
import * as net from 'net'

/**
 * Prüft ob ein Port auf 127.0.0.1 frei ist.
 * Versucht kurz zu binden — gibt true zurück wenn erfolgreich.
 */
export function isPortFree(port: number, bindAddress = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, bindAddress)
  })
}

/**
 * Sucht den ersten freien Port ab startPort.
 * Gibt null zurück wenn in maxAttempts kein freier Port gefunden wurde.
 */
export async function findFreePort(
  startPort: number,
  maxAttempts = 10,
  bindAddress = '127.0.0.1',
): Promise<number | null> {
  for (let i = 0; i < maxAttempts; i++) {
    if (startPort + i > 65535) return null
    if (await isPortFree(startPort + i, bindAddress)) return startPort + i
  }
  return null
}
