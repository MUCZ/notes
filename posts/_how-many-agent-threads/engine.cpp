// One person, many agent threads, endless tasks. Time is in minutes.
// Each step the person does one of three things:
//   1. a result is back: answer the oldest one (a reply takes T; if it is another thread, first c*n for context switching)
//   2. nothing is back and fewer than `cap` threads are open: open a new one (a normal reply, no switching unless openpay)
//   3. otherwise rest until the next result
// `eager` swaps 1 and 2: fill up to the cap first, then answer.
// A task ends after K useful replies and then pays its value. The last reply starts no agent run.
// Quality coefficient: with n open threads and n > limit, a task needs 1 + q (n - limit) times as many replies.
// So each reply is useful only with probability 1 / that number. With n <= limit nothing changes.
#include <algorithm>
#include <cmath>
#include <random>
#include <vector>
using namespace std;

struct Rng {
  mt19937_64 e;
  normal_distribution<double> z{0, 1};
  Rng(unsigned long long s) : e(s) {}
  double noise(double sd) {  // mean 1, cut to 0..2
    if (sd <= 0) return 1;
    double x;
    do x = 1 + sd * z(e); while (x < 0 || x > 2);
    return x;
  }
  int rounds(int lo, int hi) {  // normal inside its range
    double m = .5 * (lo + hi), x;
    do x = m + z(e) * (hi - lo) / 4.; while (x < lo || x > hi);
    return max(1, (int)lround(x));
  }
  double pick(const double* x, int n) { return x[(unsigned long long)(((unsigned __int128)e() * (unsigned)n) >> 64)]; }
};
struct Thread { long id; int left; double value, ready; };

// out: per window: value, switching minutes, reply minutes, rounds, minutes that results waited, open threads summed over rounds, useful replies
extern "C" void run(double A, double T, double c, double sd, int klo, int khi, int cap, int eager, int openpay, int newest,
                    const double* as, int na, const double* ts, int nt, double warm, double window, long windows,
                    unsigned long long seed, double q, int limit, double* out) {
  uniform_real_distribution<double> U(0, 1);
  Rng g(seed);
  vector<Thread> open;
  double t = 0, end = warm + window * windows;
  long last = -1, id = 0;
  fill(out, out + 7 * windows, 0.);
  while (true) {
    int b = -1;
    for (int i = 0; i < (int)open.size(); i++)
      if (open[i].ready <= t && (b < 0 || (newest ? open[i].ready > open[b].ready : open[i].ready < open[b].ready))) b = i;
    bool room = (int)open.size() < cap;
    double sw = 0, queued = 0;
    if (room && (b < 0 || eager)) {
      open.push_back({id++, g.rounds(klo, khi), g.noise(sd), t});
      b = open.size() - 1;
      if (openpay && last >= 0) sw = c * open.size() * g.noise(sd);
    } else if (b < 0) {
      t = min_element(open.begin(), open.end(), [](auto& p, auto& q) { return p.ready < q.ready; })->ready;
      continue;
    } else {
      queued = t - open[b].ready;
      if (open[b].id != last) sw = c * open.size() * g.noise(sd);
    }
    double reply = nt ? g.pick(ts, nt) : T * g.noise(sd);
    int n = open.size();
    t += sw + reply;
    if (t >= end) return;
    last = open[b].id;
    double won = 0;
    int useful = n <= limit || U(g.e) * (1 + q * (n - limit)) < 1;
    open[b].left -= useful;
    if (open[b].left == 0) { won = open[b].value; open.erase(open.begin() + b); }
    else open[b].ready = t + (na ? g.pick(as, na) : A * g.noise(sd));
    if (t < warm) continue;
    double* o = out + 7 * (long)((t - warm) / window);
    o[0] += won; o[1] += sw; o[2] += reply; o[3] += 1; o[4] += queued; o[5] += n; o[6] += useful;
  }
}
