// One simulation for the whole note. N = 5,000 items, true top K = 50.
// Item i has a hidden score u ~ Normal(0,1). Each look adds fresh noise:
//   preview look: u + Normal(0, s1), full look: u + Normal(0, s2).
// A person keeps a preview when the noisy score passes a fixed bar, and picks the
// best noisy score(s) in a group. The methods see only these choices.
//
// Usage: engine TRIALS SEED THREADS < jobs > results(json lines)
// Job line: id method s1 s2 M D budget_minutes focus
//   method: preview | knockout | preview+knockout | focus   (M = 5000 means no previews)
//           single: one full look at each photo, yes or no
//           repeat-knockout: each question is asked until one photo wins twice
//           second+focus: dropped photos get a second preview, then focus
//   D: group size (2, 4, 8, 16). focus: rank of the cutoff that late choices aim at,
//   or, for a knockout, the number of places to fill.
// Environment: SLOPE, REFIT and GROUPNOISE change the score model and the noise in large groups.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <numeric>
#include <random>
#include <sstream>
#include <string>
#include <thread>
#include <vector>
using namespace std;

constexpr int N = 5000, K = 50, NONE = -1, LMAX = 200;
constexpr double PAGE = 7.55, TAP = 0.35, PAIR = 2.30, STEP = 0.65;
int REFIT = 25; double SLOPE = 2.0, SMALLN = 1.0;   // SMALLN: extra noise factor in groups of 8 or more

struct Clock {                       // seconds in the fast stretches, by kind of question
    double prev = 0, small = 0, big = 0; long q = 0;
    double total() const { return prev + small + big; }
    static double cost(int n, int k) { return PAIR + (n - 2) * STEP + (k - 1) * TAP; }
    void ask(int n, int k) { (n > 4 ? big : small) += cost(n, k); ++q; }
};
struct World { vector<double> u; vector<int> rank; };
struct Res { Clock c; double kept = 0; vector<int> list; };

double inv(double p) { double lo = -10, hi = 10; for (int i = 0; i < 80; ++i) { double m = (lo + hi) / 2; (0.5 * erfc(-m / sqrt(2.0)) < p ? lo : hi) = m; } return (lo + hi) / 2; }

World make(mt19937_64& r) {
    normal_distribution<double> z; World w; w.u.resize(N); w.rank.resize(N);
    for (auto& x : w.u) x = z(r);
    vector<int> o(N); iota(o.begin(), o.end(), 0);
    sort(o.begin(), o.end(), [&](int a, int b) { return w.u[a] > w.u[b]; });
    for (int i = 0; i < N; ++i) w.rank[o[i]] = i + 1;
    return w;
}
vector<int> screen(const World& w, int M, double s1, Clock& c, mt19937_64& r) {
    normal_distribution<double> e(0, s1); double bar = inv(1 - double(M) / N) * sqrt(1 + s1 * s1);
    vector<int> kept; for (int i = 0; i < N; ++i) if (w.u[i] + e(r) > bar) kept.push_back(i);
    c.prev += ((N + 15) / 16) * PAGE + kept.size() * TAP;
    return kept;
}

// Photos that the first preview drops get a second one. The bar is set so that about M are kept in total.
vector<int> screenTwice(const World& w, int M, double s1, Clock& c, mt19937_64& r) {
    auto P = [](double x) { return 0.5 * erfc(-x / sqrt(2.0)); };
    auto kept = [&](double bar) { double t = 0, h = 0.01; for (double u = -8; u < 8; u += h) { double miss = P((bar - u) / s1); t += h * exp(-u * u / 2) / sqrt(2 * M_PI) * (1 - miss * miss); } return t; };
    static thread_local double lastM = -1, lastS = -1, bar = 0;
    if (lastM != M || lastS != s1) { double lo = -5, hi = 12; for (int i = 0; i < 50; ++i) { double m = (lo + hi) / 2; (kept(m) > double(M) / N ? lo : hi) = m; } bar = (lo + hi) / 2; lastM = M; lastS = s1; }
    normal_distribution<double> e(0, s1); vector<int> in, out;
    for (int i = 0; i < N; ++i) (w.u[i] + e(r) > bar ? in : out).push_back(i);
    c.prev += ((N + 15) / 16 + (out.size() + 15) / 16) * PAGE;
    for (int i : out) if (w.u[i] + e(r) > bar) in.push_back(i);
    c.prev += in.size() * TAP;
    return in;
}

// D-way knockout that reuses earlier winners, run until all places are filled.
vector<int> knockout(vector<int> pool, int D, int places, const World& w, double s2, Clock& c, mt19937_64& r, int wins = 1) {
    shuffle(pool.begin(), pool.end(), r);
    int base = 0, cap = 1; while (cap < (int)pool.size()) { base += cap; cap *= D; }
    vector<int> t(base + cap, NONE); copy(pool.begin(), pool.end(), t.begin() + base);
    normal_distribution<double> e(0, s2 * (D > 4 ? SMALLN : 1));
    auto play = [&](int i) {
        int n = 0, best = NONE, got[17] = {};
        for (int more = 1; more;) {
            n = 0; double bv = -1e9; int bj = 0;
            for (int j = 1; j <= D; ++j) { int v = t[D * i + j]; if (v == NONE) continue; ++n; double x = w.u[v] + e(r); if (x > bv) { bv = x; best = v; bj = j; } }
            if (n > 1) c.ask(n, 1);
            more = n > 1 && ++got[bj] < wins;
        }
        t[i] = best;
    };
    for (int i = base - 1; i >= 0; --i) play(i);
    vector<int> top;
    while ((int)top.size() < places && t[0] != NONE) {
        int id = t[0]; top.push_back(id); if ((int)top.size() == places) break;
        int i = 0; while (i < base) { int k = D * i + 1; while (t[k] != id) ++k; i = k; }
        t[i] = NONE; while (i > 0) { i = (i - 1) / D; play(i); }
    }
    return top;
}

// Shuffled groups first, then questions near the cutoff. Never sorts the winners on purpose.
// Scores are the most likely ones given ALL past choices (logistic model, Normal(0,1) prior),
// refitted after each sweep and after every REFIT late questions.
vector<int> focus(const vector<int>& pool, int D, int F, double budget, const World& w, double s2, Clock& c, mt19937_64& r) {
    int M = pool.size(); vector<double> mu(M, 0), var(M, 1), pri(M, 0), G(M), H(M);
    struct Q { int n, k; int it[16]; };           // it[0..k-1] were picked
    vector<Q> qs; vector<int> p(M); iota(p.begin(), p.end(), 0); shuffle(p.begin(), p.end(), r);
    uniform_real_distribution<double> un(0, 1); normal_distribution<double> e(0, 1);
    auto better = [&](int a, int b) { return mu[a] > mu[b]; };
    auto fits = [&](int n, int k, double lim) { return c.total() + Clock::cost(n, k) <= lim; };
    auto add = [&](const Q& q) {
        double wt = 2.0 / q.n;
        for (int i = 0; i < q.k; ++i) for (int j = q.k; j < q.n; ++j) {
            int a = q.it[i], b = q.it[j]; double x = 1 / (1 + exp((mu[a] - mu[b]) * SLOPE));
            double gg = SLOPE * x * wt, hh = SLOPE * SLOPE * x * (1 - x) * wt;
            G[a] += gg; G[b] -= gg; H[a] += hh; H[b] += hh;
        }
    };
    auto refit = [&](int rounds) {
        for (int t = 0; t < rounds; ++t) {
            fill(G.begin(), G.end(), 0); fill(H.begin(), H.end(), 0);
            for (auto& q : qs) add(q);
            for (int i = 0; i < M; ++i) { var[i] = 1 / (1 + H[i]); mu[i] += 0.6 * (G[i] - mu[i]) * var[i]; }
        }
    };
    auto ask = [&](int at, int n, int k) {
        double x[16]; int o[16]; double sd = s2 * (n > 4 ? SMALLN : 1); Q q{n, k, {}};
        for (int i = 0; i < n; ++i) { x[i] = w.u[pool[p[at + i]]] + sd * e(r); o[i] = i; }
        partial_sort(o, o + k, o + n, [&](int a, int b) { return x[a] > x[b]; });
        sort(o + k, o + n); for (int i = 0; i < n; ++i) q.it[i] = p[at + o[i]];
        qs.push_back(q); c.ask(n, k);
        for (int i = 0; i < n; ++i) G[q.it[i]] = H[q.it[i]] = 0;       // quick local update until the next refit
        add(q);
        for (int i = 0; i < n; ++i) { int a = q.it[i]; var[a] = 1 / (1 / var[a] + H[a]); mu[a] += G[a] * var[a]; }
    };
    double t0 = c.total(), span = max(0.0, budget - t0);
    auto sweep = [&](int m, double lim) {             // one look at the best m items, in shuffled groups
        if (m < M) nth_element(p.begin(), p.begin() + m, p.end(), better);
        shuffle(p.begin(), p.begin() + m, r);
        for (int j = 0; j < m; j += D) {
            int n = min(D, m - j); if (n < 2) break;
            int k = min(n - 1, max(1, n / 4));
            if (!fits(n, k, lim)) break;
            ask(j, n, k);
        }
        refit(8);
    };
    sweep(M, budget);
    for (int a = M; a > 320 && c.total() - t0 < span * 0.8;) { a = max(160, a / 3); sweep(a, t0 + span * 0.8); }
    double pairsFrom = c.total() + (budget - c.total()) * 0.8; int late = 0, S = M;
    auto narrow = [&] { S = min(M, 500); if (S < M) nth_element(p.begin(), p.begin() + S, p.end(), better); };
    narrow();
    while (S > F && fits(2, 1, budget)) {
        if (++late % REFIT == 0) { refit(2); narrow(); }
        int n = (D > 2 && fits(D, D / 2, pairsFrom)) ? D : 2;
        nth_element(p.begin(), p.begin() + F, p.begin() + S, better);
        double in = 1e9; for (int i = 0; i < F; ++i) in = min(in, mu[p[i]]);
        double edge = (in + mu[p[F]]) / 2;
        for (int i = 0; i < S; ++i) pri[p[i]] = 1.65 * sqrt(var[p[i]]) - fabs(mu[p[i]] - edge) + un(r) * 1e-5;
        auto lo = [&](int a, int b) { return pri[a] < pri[b]; };
        if (n == 2) {
            auto a = max_element(p.begin(), p.begin() + F, lo), b = max_element(p.begin() + F, p.begin() + S, lo);
            iter_swap(p.begin() + 1, b); if (a == p.begin() + 1) a = b;
            iter_swap(p.begin(), a);
        } else nth_element(p.begin(), p.begin() + n, p.begin() + S, [&](int a, int b) { return pri[a] > pri[b]; });
        ask(0, n, n / 2);
    }
    refit(12);
    int m = min(M, LMAX); partial_sort(p.begin(), p.begin() + m, p.end(), better);
    vector<int> out; for (int i = 0; i < m; ++i) out.push_back(pool[p[i]]);
    return out;
}

struct Job { string id, method; double s1, s2; int M, D; double B; int F; };

int main(int argc, char** argv) {
    int T = atoi(argv[1]); unsigned long long seed = atoll(argv[2]); int th = atoi(argv[3]);
    if (getenv("SLOPE")) SLOPE = atof(getenv("SLOPE"));
    if (getenv("REFIT")) REFIT = atoi(getenv("REFIT"));
    if (getenv("GROUPNOISE")) SMALLN = atof(getenv("GROUPNOISE"));
    vector<Job> jobs; string line;
    while (getline(cin, line)) { istringstream s(line); Job j; if (s >> j.id >> j.method >> j.s1 >> j.s2 >> j.M >> j.D >> j.B >> j.F) jobs.push_back(j); }
    vector<string> out(jobs.size()); atomic<size_t> next{0};
    auto work = [&] { for (size_t ji; (ji = next++) < jobs.size();) {
        const Job& j = jobs[ji]; vector<double> hit(LMAX + 1, 0), h50, top100; double pv = 0, sm = 0, bg = 0, q = 0, kept = 0, in100 = 0, len = 0;
        for (int t = 0; t < T; ++t) {
            mt19937_64 rw(seed * 1000003ULL + t), r(seed * 7919ULL + t * 104729ULL + 17);
            World w = make(rw); Clock c; vector<int> pool, list;
            bool none = j.M >= N;
            if (!none) pool = j.method == "second+focus" ? screenTwice(w, j.M, j.s1, c, r) : screen(w, j.M, j.s1, c, r); else { pool.resize(N); iota(pool.begin(), pool.end(), 0); }
            kept += pool.size();
            if (j.method == "preview") list = pool;
            else if (j.method == "single") { list = screen(w, K, j.s2, c, r); c.prev = 0; c.small = N * (PAIR - STEP); c.q = N; }
            else if (j.method.find("knockout") != string::npos) list = knockout(pool, j.D, j.F, w, j.s2, c, r, j.method[0] == 'r' ? 2 : 1);
            else list = focus(pool, j.D, j.F, j.B * 60, w, j.s2, c, r);
            int h = 0, h5 = 0, hh = 0;
            for (int L = 1; L <= LMAX; ++L) { if (L <= (int)list.size()) { int k = w.rank[list[L - 1]]; h += k <= K; if (L <= K) hh += k <= 100; } if (L == K) h5 = h; hit[L] += h; }
            if (j.method == "preview" || j.method == "single") { h5 = 0; for (int id : list) h5 += w.rank[id] <= K; }
            h50.push_back(h5); in100 += hh; len += list.size();
            pv += c.prev; sm += c.small; bg += c.big; q += c.q;
        }
        sort(h50.begin(), h50.end()); double m = accumulate(h50.begin(), h50.end(), 0.0) / T, v = 0; for (double x : h50) v += (x - m) * (x - m);
        ostringstream o; o.precision(6);
        o << "{\"id\":\"" << j.id << "\",\"method\":\"" << j.method << "\",\"s1\":" << j.s1 << ",\"s2\":" << j.s2 << ",\"M\":" << j.M << ",\"D\":" << j.D << ",\"B\":" << j.B << ",\"F\":" << j.F
          << ",\"trials\":" << T << ",\"kept\":" << kept / T << ",\"sec\":[" << pv / T << "," << sm / T << "," << bg / T << "],\"questions\":" << q / T
          << ",\"hits\":" << m << ",\"sd\":" << sqrt(v / (T - 1)) << ",\"p10\":" << h50[T / 10] << ",\"p90\":" << h50[T - 1 - T / 10] << ",\"in100\":" << in100 / T << ",\"H\":[";
        for (int L = 1; L <= LMAX; ++L) o << (L > 1 ? "," : "") << hit[L] / T;
        o << "]}"; out[ji] = o.str();
    } };
    vector<thread> ts; for (int i = 0; i < th; ++i) ts.emplace_back(work); for (auto& t : ts) t.join();
    for (auto& s : out) puts(s.c_str());
}
