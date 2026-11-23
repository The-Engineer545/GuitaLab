/**
 * Estabiliza las lecturas de tono: mediana de las últimas lecturas válidas
 * y una breve "memoria" para que la aguja no desaparezca entre ventanas.
 */
export class PitchSmoother {
  private history: number[] = [];
  private misses = 0;

  constructor(
    private readonly size = 5,
    /** Lecturas vacías seguidas antes de soltar la nota. */
    private readonly holdFrames = 12,
  ) {}

  push(frequency: number | null): number | null {
    if (frequency === null) {
      this.misses++;
      if (this.misses > this.holdFrames) this.history = [];
      return this.current();
    }
    this.misses = 0;
    // Si salta más de un semitono y medio, empezamos de nuevo (nota nueva).
    const last = this.history[this.history.length - 1];
    if (last && Math.abs(1200 * Math.log2(frequency / last)) > 150) this.history = [];
    this.history.push(frequency);
    if (this.history.length > this.size) this.history.shift();
    return this.current();
  }

  current(): number | null {
    if (this.history.length === 0) return null;
    const sorted = [...this.history].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  reset(): void {
    this.history = [];
    this.misses = 0;
  }
}
