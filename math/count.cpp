// Count Sama grids on an h x w rectangle by a cell-by-cell transfer ("broken profile") DP.
//
// A Sama grid: every cell holds 0, 1 or 2, and its number equals how many of its
// edge-neighbours hold the same number. (3 and 4 are impossible; see docs/maths.md.)
//
// The frontier holds, for each of the last w cells placed, its value v and how many
// twins it has met so far. Six combinations: (0,0) (1,0) (1,1) (2,0) (2,1) (2,2).
// A cell leaves the frontier when the cell below it is placed; it must then be exact.
//
// Usage: count H W        -> prints the number of Sama grids on an H x W board
//        count N          -> same as count N N
// Counts are exact (128-bit).
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <string>
#include <algorithm>

typedef unsigned __int128 u128;
typedef uint64_t u64;

struct Table {
    std::vector<u64> key;   // state + 1; 0 means empty
    std::vector<u128> val;
    size_t mask = 0, used = 0;
    void init(size_t cap) {
        size_t c = 1024;
        while (c < cap) c <<= 1;
        key.assign(c, 0);
        val.assign(c, 0);
        mask = c - 1;
        used = 0;
    }
    static inline u64 mix(u64 x) {
        x ^= x >> 31; x *= 0x9E3779B97F4A7C15ULL; x ^= x >> 29; x *= 0xBF58476D1CE4E5B9ULL; x ^= x >> 32;
        return x;
    }
    void grow() {
        std::vector<u64> ok; std::vector<u128> ov;
        ok.swap(key); ov.swap(val);
        init((mask + 1) * 2);
        for (size_t i = 0; i < ok.size(); i++) if (ok[i]) add(ok[i] - 1, ov[i]);
    }
    inline void add(u64 state, u128 ways) {
        if ((used + 1) * 10 > (mask + 1) * 7) grow();
        u64 k = state + 1;
        size_t i = mix(k) & mask;
        while (key[i] && key[i] != k) i = (i + 1) & mask;
        if (!key[i]) { key[i] = k; val[i] = ways; used++; }
        else val[i] += ways;
    }
};

static const int V_OF[6] = {0, 1, 1, 2, 2, 2};
static const int C_OF[6] = {0, 0, 1, 0, 1, 2};
static const int CODE[3][3] = {{0, -1, -1}, {1, 2, -1}, {3, 4, 5}};
static const u64 EMPTY = 7;

static std::string str(u128 x) {
    if (x == 0) return "0";
    std::string s;
    while (x) { s += char('0' + (int)(x % 10)); x /= 10; }
    std::reverse(s.begin(), s.end());
    return s;
}

u128 count(int h, int w, size_t* peak_out) {
    Table cur, nxt;
    u64 start = 0;
    for (int c = 0; c < w; c++) start |= EMPTY << (3 * c);
    cur.init(1024);
    cur.add(start, 1);
    size_t peak = 1;
    for (int r = 0; r < h; r++) {
        for (int c = 0; c < w; c++) {
            const int sh = 3 * c, shl = 3 * (c - 1);
            const bool last_row = (r == h - 1), last_col = (c == w - 1);
            const int rem = (last_col ? 0 : 1) + (last_row ? 0 : 1);
            nxt.init(cur.used * 2 + 1024);
            for (size_t i = 0; i <= cur.mask; i++) {
                if (!cur.key[i]) continue;
                const u64 fr = cur.key[i] - 1;
                const u128 ways = cur.val[i];
                const u64 upc = (fr >> sh) & 7;
                u64 base = fr & ~(7ULL << sh);
                int lv = -1, lcnt = 0;
                if (c > 0) {
                    const u64 lc = (fr >> shl) & 7;
                    lv = V_OF[lc]; lcnt = C_OF[lc];
                    base &= ~(7ULL << shl);
                }
                for (int v = 0; v < 3; v++) {
                    int cnt = 0;
                    if (upc != EMPTY) {
                        const int uv = V_OF[upc];
                        int ucnt = C_OF[upc];
                        if (uv == v) { ucnt++; cnt++; }
                        if (ucnt != uv) continue;            // the cell above is now complete
                    }
                    u64 nf = base;
                    if (c > 0) {
                        int l2 = lcnt;
                        if (lv == v) { l2++; cnt++; }
                        if (l2 > lv) continue;
                        if (l2 + (last_row ? 0 : 1) < lv) continue;
                        nf |= (u64)CODE[lv][l2] << shl;
                    }
                    if (cnt > v || cnt + rem < v) continue;
                    nf |= (u64)CODE[v][cnt] << sh;
                    nxt.add(nf, ways);
                }
            }
            std::swap(cur, nxt);
            if (cur.used > peak) peak = cur.used;
        }
    }
    u128 total = 0;
    for (size_t i = 0; i <= cur.mask; i++) {
        if (!cur.key[i]) continue;
        const u64 fr = cur.key[i] - 1;
        bool ok = true;
        for (int c = 0; c < w && ok; c++) {
            const u64 code = (fr >> (3 * c)) & 7;
            if (V_OF[code] != C_OF[code]) ok = false;
        }
        if (ok) total += cur.val[i];
    }
    if (peak_out) *peak_out = peak;
    return total;
}

int main(int argc, char** argv) {
    if (argc < 2) { fprintf(stderr, "usage: count H [W]\n"); return 1; }
    int h = atoi(argv[1]), w = argc > 2 ? atoi(argv[2]) : h;
    if (w > h) std::swap(h, w);   // the count is symmetric; keep the frontier short
    if (w > 21) { fprintf(stderr, "width too large for 64-bit frontier\n"); return 1; }
    size_t peak = 0;
    u128 total = count(h, w, &peak);
    printf("%d %d %s  (peak states %zu)\n", h, w, str(total).c_str(), peak);
    return 0;
}
