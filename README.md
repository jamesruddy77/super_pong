# super_pong

## Play Super Pong

[▶ Play Super Pong online](https://jamesruddy77.github.io/super_pong/)

Open index.html in a modern browser. See GAME_GUIDE.md for controls and power details.

## New arena controls

Move with **W A S D**, boost with **Shift**, and catch the ball with **E**. The Boost and Catch buttons also work with touch. Only the centre openings at each end score.

## Play online

Open **Play → Online room → Create room** and share the four-digit code with your friend. Your friend opens **Play → Online room**, enters the code and selects **Join**. In Super Power mode, both players choose a card before the match starts.

Rooms try a direct PeerJS connection for lower latency and automatically fall back to EMQX’s public MQTT relay. The match label shows the active connection and round-trip time. Connection services may receive network addresses. Relay messages are public. Keep the host tab open during the match. Public services can be unavailable.

Online play predicts your paddle locally and updates movement and game state up to 60 times per second. Older movement updates can be discarded when newer ones arrive. Actions and match events are delivered reliably. Network distance and the relay can still add delay.

Catch works only when the ball is within 72 court units of the edge of your paddle.

## Try Super Fireball

Choose **Play → Super Power → Feature Fireball**, start the match, and select the Fireball card. Press **Space** during a rally to launch it.

## Try Zoltraak

Choose **Play → Super Power → Feature Zoltraak** and select its legendary card. Hold **Space** or hold the power button to charge. Release to cast. Charging prevents movement and grows both the circle and the beam up to maximum size after 2.5 seconds. A hit disperses the opponent for 15 seconds.

## CPU powers and Mythic cards

In local Super Power matches, the CPU draws and uses its own power. The match label shows its choice. Hard CPUs choose the highest rarity from three cards and react more quickly.

Choose **Feature Dominion** to guarantee the Mythic Celestial Dominion card. Activate it with Space to freeze the opponent for six seconds, widen your paddle, slow the ball and guard your goal for ten seconds. It has a 40-second cooldown.

## Try Cataclysm

Choose **Play → Super Power → Feature Cataclysm**, then select the Transcendent card. Press **Space** to begin the meteor cinematic and win the match. CPUs and online opponents can use it too. Its initial random draw weight is 0.25%.

