import random
import statistics

SIMULATIONS = 1_000_000
SEED = 20261203
TARGET_BEFORE_EXCHANGE = 25
P_ONE = 0.025
P_FIVE = 0.003
PITY_MISSES = 50
PULL_COST = 50


def simulate_normal_pool(rng):
    medals = pulls = misses = track = 0
    while True:
        pulls += 1
        roll = rng.random()
        if roll < P_ONE:
            medals += 1
            misses = 0
        elif roll < P_ONE + P_FIVE:
            medals += 5
            misses = 0
        elif misses >= PITY_MISSES:
            medals += 1  # 51st opening after 50 consecutive misses
            misses = 0
        else:
            misses += 1

        track += 1
        if track in (20, 40):
            medals += 1
        elif track == 60:
            medals += 2
            track = 0

        if medals >= TARGET_BEFORE_EXCHANGE:
            medals += 1  # one-time exchange; target total is at least 26
            return pulls, medals


def quantile(values, p):
    ordered = sorted(values)
    return ordered[int((len(ordered) - 1) * p)]


def main():
    rng = random.Random(SEED)
    pulls = [simulate_normal_pool(rng)[0] for _ in range(SIMULATIONS)]
    avg_pulls = statistics.mean(pulls)
    avg_cost = avg_pulls * PULL_COST
    special_cost = 120 * 100
    difference = special_cost - avg_cost
    league_coins = difference * 2535 / 650

    print(f"Simulations: {SIMULATIONS:,}; seed: {SEED}")
    print(f"Average pulls: {avg_pulls:.6f}")
    print(f"Average cost: {avg_cost:.5f} Treasure Tokens")
    for p in (0.50, 0.75, 0.90, 0.95, 0.99):
        q = quantile(pulls, p)
        print(f"P{int(p * 100)}: {q} pulls; {q * PULL_COST} tokens")
    print(f"Special pool: 120 pulls; {special_cost} tokens; 26 medals")
    print(f"Average saving: {difference:.5f} Treasure Tokens")
    print(f"Equivalent League Coins: {league_coins:.2f}")
    print(f"Linear TWD estimate at 6.1 coins/NT$: {league_coins / 6.1:.2f}")


if __name__ == "__main__":
    main()
