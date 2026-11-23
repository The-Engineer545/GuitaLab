/**
 * Detecta el instante en que se pulsa una cuerda: un salto brusco de volumen
 * respecto a los cuadros anteriores. Sirve para notas repetidas (Sol, Sol…).
 */
export class OnsetDetector {
  private history: number[] = [];
  private lastOnset = -Infinity;

  constructor(
    private readonly ratio = 1.5,
    private readonly minLevel = 0.012,
    /** Tiempo mínimo entre dos ataques (s). */
    private readonly refractory = 0.09,
    private readonly historySize = 8,
  ) {}

  push(level: number, time: number): boolean {
    const floor = this.history.length ? Math.min(...this.history) : 0;
    this.history.push(level);
    if (this.history.length > this.historySize) this.history.shift();
    if (level < this.minLevel) return false;
    if (time - this.lastOnset < this.refractory) return false;
    if (level > floor * this.ratio) {
      this.lastOnset = time;
      // A partir de aquí se compara con el propio ataque, no con el silencio previo.
      this.history = [level];
      return true;
    }
    return false;
  }

  reset(): void {
    this.history = [];
    this.lastOnset = -Infinity;
  }
}
