# super_pong

## Play Super Pong

[▶ Play Super Pong online](https://jamesruddy77.github.io/super_pong/)

Open index.html in a modern browser. See GAME_GUIDE.md for controls and power details.

## New arena controls

Move with **W A S D**, boost with **Shift**, and catch the ball with **E**. The Boost and Catch buttons also work with touch. Only the centre openings at each end score.

## Play online

Open **Play → Online room → Create room** and share the four-digit code with your friend. Your friend opens **Play → Online room**, enters the code and selects **Join**. In Super Power mode, both players choose a card before the match starts.

Rooms relay game updates through EMQX’s public MQTT broker, so a direct browser connection is unnecessary. Game messages on this shared service are public. Keep the host tab open during the match. The public broker is intended for testing and can be unavailable.

Catch works only when the ball is within 72 court units of the edge of your paddle.

## Try Super Fireball

Choose **Play → Super Power → Feature Fireball**, start the match, and select the Fireball card. Press **Space** during a rally to launch it.

