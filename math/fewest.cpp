// The fewest givens a Sama puzzle can have.
//
// For an n x n board: list every Sama grid, then look for the smallest set of
// (cell, value) pairs that exactly one grid agrees with. Such a set is a puzzle
// with a unique solution, and no smaller puzzle exists.
//
// Search: fix k, try all k-subsets of cells together with all values, keeping at
// each step the list of grids still consistent. The first cell is taken from one
// octant of the board only: any set of cells can be turned or flipped so that
// one of its cells lands there, so nothing is missed.
//
// Usage: fewest N [KMAX] [all|first]
//   prints the minimum number of givens and examples.
//   all    list every minimal puzzle the search reaches (one per line: "puzzle solution")
//   first  stop at the first one found (for big boards, where the full level takes hours)
//   extend only scan sets of exactly KMAX givens, and whenever one leaves just a
//          handful of grids, try one more given. Finds a puzzle with KMAX+1 givens
//          without the (much longer) full search at that size; it proves nothing
//          if it finds none.
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <string>
#include <set>
#include <algorithm>

static int N, CELLS;
static std::vector<uint8_t> grids;      // all grids, CELLS bytes each (row after row)
static std::vector<std::vector<uint8_t>> col;   // the same, turned round: col[cell][grid]. Scanning one cell
                                                // across a list of grids then stays in a few megabytes of memory.
static size_t G;

// ---- enumerate all Sama grids on the N x N board ----
static uint8_t cur[256];
static int same(int r, int c) {
    int v = cur[r * N + c], k = 0;
    if (r > 0 && cur[(r - 1) * N + c] == v) k++;
    if (c > 0 && cur[r * N + c - 1] == v) k++;
    if (c < N - 1 && cur[r * N + c + 1] == v) k++;
    if (r < N - 1 && cur[(r + 1) * N + c] == v) k++;
    return k;
}
static void enumerate(int i) {
    if (i == CELLS) {
        for (int c = 0; c < N; c++) if (same(N - 1, c) != cur[(N - 1) * N + c]) return;
        grids.insert(grids.end(), cur, cur + CELLS);
        return;
    }
    int r = i / N, c = i % N;
    for (int v = 0; v < 3; v++) {
        cur[i] = v;
        bool ok = true;
        if (r > 0 && same(r - 1, c) != cur[(r - 1) * N + c]) ok = false;   // cell above is complete
        if (ok && c > 0) {
            int k = same(r, c - 1), need = cur[i - 1];
            if (k > need || k + (r < N - 1 ? 1 : 0) < need) ok = false;
        }
        if (ok) enumerate(i + 1);
    }
    cur[i] = 9;   // "not placed": never equal to a real value
}

// ---- search for a k-given puzzle ----
static int K;
static std::vector<int> chosen;                       // cells picked so far
static std::set<uint32_t> winners;                    // grids that have a K-given puzzle
static std::vector<std::vector<int>> examples;        // {grid, cells...}
static uint64_t found = 0;
static bool wantAll = false, stopAtFirst = false, extendMode = false, extended = false;
static std::vector<int> extCells; static uint32_t extGrid = 0;
static size_t keep = 6;

static void dfs(const std::vector<uint32_t>& list, int depth, int from) {
    // list: grids consistent with the choices so far (all agree with each other on chosen cells)
    if ((stopAtFirst && found) || extended) return;
    if (depth == K - 1) {
        for (int cell = from; cell < CELLS; cell++) {
            if (std::find(chosen.begin(), chosen.end(), cell) != chosen.end()) continue;
            uint32_t cnt[3] = {0, 0, 0}, who[3] = {0, 0, 0};
            const uint8_t* cv = col[cell].data();
            for (uint32_t g : list) { int v = cv[g]; cnt[v]++; who[v] = g; }
            if (extendMode && !extended) for (int v = 0; v < 3; v++) if (cnt[v] >= 2 && cnt[v] <= 20000) {
                std::vector<uint32_t> few;
                for (uint32_t g : list) if (cv[g] == v) few.push_back(g);
                for (int c2 = 0; c2 < CELLS && !extended; c2++) {
                    if (c2 == cell || std::find(chosen.begin(), chosen.end(), c2) != chosen.end()) continue;
                    uint32_t n2[3] = {0, 0, 0}, w2[3] = {0, 0, 0};
                    for (uint32_t g : few) { int u = col[c2][g]; n2[u]++; w2[u] = g; }
                    for (int u = 0; u < 3; u++) if (n2[u] == 1) {
                        extended = true; extGrid = w2[u];
                        extCells = chosen; extCells.push_back(cell); extCells.push_back(c2);
                        break;
                    }
                }
            }
            for (int v = 0; v < 3; v++) if (cnt[v] == 1) {
                found++;
                winners.insert(who[v]);
                if (examples.size() < keep) {
                    std::vector<int> e = {(int)who[v]};
                    e.insert(e.end(), chosen.begin(), chosen.end());
                    e.push_back(cell);
                    examples.push_back(e);
                }
            }
        }
        return;
    }
    std::vector<uint32_t> part[3];
    for (int cell = from; cell < CELLS; cell++) {
        if (std::find(chosen.begin(), chosen.end(), cell) != chosen.end()) continue;
        for (auto& p : part) p.clear();
        const uint8_t* cv = col[cell].data();
        for (uint32_t g : list) part[cv[g]].push_back(g);
        chosen.push_back(cell);
        for (int v = 0; v < 3; v++) if (part[v].size() > 1) dfs(part[v], depth + 1, cell + 1);
        chosen.pop_back();
    }
}

int main(int argc, char** argv) {
    if (argc < 2) { fprintf(stderr, "usage: fewest N [KMAX]\n"); return 1; }
    N = atoi(argv[1]); CELLS = N * N;
    int kmax = argc > 2 ? atoi(argv[2]) : 8;
    if (argc > 3 && std::string(argv[3]) == "all") { wantAll = true; keep = 100000; }
    if (argc > 3 && std::string(argv[3]) == "first") stopAtFirst = true;
    if (argc > 3 && std::string(argv[3]) == "extend") extendMode = true;
    for (int i = 0; i < 256; i++) cur[i] = 9;
    enumerate(0);
    G = grids.size() / CELLS;
    col.assign(CELLS, std::vector<uint8_t>(G));
    for (size_t g = 0; g < G; g++) for (int i = 0; i < CELLS; i++) col[i][g] = grids[g * CELLS + i];
    printf("%dx%d: %zu grids\n", N, N, G);
    if (G == 1) { printf("minimum givens: 0 (the empty puzzle has one solution)\n"); return 0; }
    std::vector<uint32_t> all(G);
    for (size_t g = 0; g < G; g++) all[g] = (uint32_t)g;
    for (K = extendMode ? kmax : 1; K <= kmax; K++) {
        found = 0; winners.clear(); examples.clear();
        // first cell: one octant (r <= c, both in the top-left quarter, rounded up)
        int half = (N + 1) / 2;
        if (K == 1) {
            for (int r = 0; r < half; r++) for (int c = r; c < half; c++) {
                chosen.clear();
                int cell = r * N + c;
                uint32_t cnt[3] = {0, 0, 0}, who[3] = {0, 0, 0};
                for (uint32_t g : all) { int v = grids[(size_t)g * CELLS + cell]; cnt[v]++; who[v] = g; }
                for (int v = 0; v < 3; v++) if (cnt[v] == 1) { found++; winners.insert(who[v]); if (examples.size() < 6) examples.push_back({(int)who[v], cell}); }
            }
        } else {
            for (int r = 0; r < half && !extended; r++) for (int c = r; c < half && !extended; c++) {
                int cell = r * N + c;
                std::vector<uint32_t> part[3];
                for (uint32_t g : all) part[grids[(size_t)g * CELLS + cell]].push_back(g);
                chosen.assign(1, cell);
                for (int v = 0; v < 3; v++) if (part[v].size() > 1) dfs(part[v], 1, 0);
                fprintf(stderr, "    k=%d: first cell r%dc%d done\n", K, r + 1, c + 1);
            }
        }
        if (extended) {
            std::string puzzle, sol;
            for (int i = 0; i < CELLS; i++) {
                bool given = std::find(extCells.begin(), extCells.end(), i) != extCells.end();
                char ch = '0' + grids[(size_t)extGrid * CELLS + i];
                puzzle += given ? ch : '.'; sol += ch;
                if (i % N == N - 1 && i < CELLS - 1) { puzzle += '/'; sol += '/'; }
            }
            printf("a puzzle with %d givens and one solution:\n  puzzle %s  solution %s\n", K + 1, puzzle.c_str(), sol.c_str());
            return 0;
        }
        printf("  %d givens: %s\n", K, found ? "possible" : "impossible");
        fflush(stdout);
        if (found) {
            printf("minimum givens: %d\n", K);
            if (!stopAtFirst) printf("grids (up to turning and flipping the cell set) reached by the search: %zu\n", winners.size());
            for (auto& e : examples) {
                std::string puzzle, sol;
                for (int i = 0; i < CELLS; i++) {
                    bool given = std::find(e.begin() + 1, e.end(), i) != e.end();
                    char ch = '0' + grids[(size_t)e[0] * CELLS + i];
                    puzzle += given ? ch : '.'; sol += ch;
                    if (i % N == N - 1 && i < CELLS - 1) { puzzle += '/'; sol += '/'; }
                }
                printf(wantAll ? "%s %s\n" : "  puzzle %s  solution %s\n", puzzle.c_str(), sol.c_str());
            }
            return 0;
        }
    }
    printf("minimum givens: more than %d\n", kmax);
    return 0;
}
