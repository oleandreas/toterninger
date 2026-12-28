<script setup lang="ts">
interface Game {
  name: string
  description: string
  href: string
}

const games: Game[] = [
  {
    name: 'Flip 7',
    description: 'Poengark for kortspillet. Hold styr på poeng, runder og hvem som først når målet.',
    href: '/flip7/',
  },
  {
    name: 'Qwixx',
    description: 'Poengark for terningspillet. Før bare for deg selv, eller koble sammen alle rundt bordet.',
    href: '/qwixx/',
  },
]
</script>

<template>
  <div class="games">
    <h2>Andre spill</h2>
    <p class="intro">Poengark og hjelpemidler til andre spill enn terningkast.</p>

    <ul class="game-list">
      <li v-for="game in games" :key="game.href">
        <a class="game-card" :href="game.href">
          <span class="game-text">
            <span class="game-name">{{ game.name }}</span>
            <span class="game-description">{{ game.description }}</span>
          </span>
          <span class="game-arrow" aria-hidden="true">&rarr;</span>
        </a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.games {
  width: 100%;
  max-width: 500px;
  margin: 0 auto;
  padding: 16px;
}

h2 {
  font-size: 22px;
  margin: 0 0 8px;
  color: var(--text);
}

.intro {
  font-size: 15px;
  color: var(--text-secondary);
  margin: 0 0 20px;
  line-height: 1.5;
}

.game-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.game-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  text-decoration: none;
  transition: background 0.2s;
}

.game-card:hover {
  background: var(--bg-hover);
}

.game-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.game-name {
  font-size: 17px;
  font-weight: 700;
  color: var(--text);
}

.game-description {
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-secondary);
}

.game-arrow {
  font-size: 20px;
  color: var(--accent);
}
</style>
