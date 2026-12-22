/**
 * Fixed-capacity FIFO ring buffer that drops the oldest items when full.
 */
export class RingBuffer<T> {
  private readonly _capacity: number
  private _items: T[] = []

  constructor(capacity: number) {
    this._capacity = Math.max(1, capacity)
  }

  push(item: T): void {
    if (this._items.length >= this._capacity) {
      this._items.shift()
    }
    this._items.push(item)
  }

  drain(maxItems?: number): T[] {
    if (this._items.length === 0) return []
    if (maxItems === undefined || maxItems >= this._items.length) {
      const copy = this._items
      this._items = []
      return copy
    }
    return this._items.splice(0, maxItems)
  }

  get size(): number {
    return this._items.length
  }

  clear(): void {
    this._items = []
  }
}
