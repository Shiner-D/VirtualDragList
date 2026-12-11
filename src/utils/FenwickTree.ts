export class FenwickTree {
    private tree: Float64Array
    private values: Float64Array
    private size: number

    constructor(values: number[]) {
        this.size = values.length
        this.tree = new Float64Array(this.size + 1)
        this.values = new Float64Array(this.size)

        values.forEach((value, index) => {
            this.update(index, value)
        })
    }

    // 更新指定节点高度
    update(index: number, newValue: number): void {
        const delta = newValue - (this.values[index] ?? 0)

        this.values[index] = newValue
        let i = index + 1

        while (i <= this.size) {
            this.tree[i] = this.tree[i]! + delta
            i += i & -i
        }
    }

    // 查询前 count 个节点的累积高度
    query(count: number): number {
        let sum = 0
        let i = Math.min(count, this.size)

        while (i > 0) {
            sum += this.tree[i]!
            i -= i & -i
        }
        return sum
    }

    // 查询指定节点顶部位置
    getOffset(index: number): number {
        return this.query(index)
    }

    // 根据累计高度寻找节点索引
    findIndex(offset: number): number {
        let index = 0
        let sum = 0

        let bit = 1

        while (bit * 2 <= this.size) {
        bit *= 2
        }

        for (; bit > 0; bit >>= 1) {
        const next = index + bit

        if (
            next <= this.size && sum + this.tree[next]! <= offset
        ) {
            index = next
            sum += this.tree[next]!
        }
        }

        return Math.min(index, this.size - 1)
    }

    get total(): number {
        return this.query(this.size)
    }
}