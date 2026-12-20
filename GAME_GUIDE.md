# Super Pong

Play at [Super Pong online](https://jamesruddy77.github.io/super_pong/) or open **index.html** locally in a modern browser.

## Controls

| Action | Keyboard | Touch or mouse |
|---|---|---|
| Move in 2D | W A S D or arrow keys | Move or drag on the court |
| Boost | Shift | Boost button |
| Catch | E | Catch button |
| Use equipped power | Space | Space button |
| Pause | Esc | Pause button |
| Skip goal replay | Enter | Skip replay button |

Boost travels in the current movement direction for 0.52 seconds. With no direction selected it travels right. Contact with the CPU during a boost stuns and flings its paddle. Boost has a four-second cooldown.

Catch pulls the ball to your paddle for 0.5 seconds when the ball is within 72 court units of the paddle's edge. It clears the ball's momentum and releases it with a fresh velocity. Catch has a four-second cooldown.

## Online rooms

Choose **Play → Online room → Create room** to get a four-digit code. Share it with your friend, who selects **Join** and enters the code under Online room. The host's Normal or Super Power selection determines the match mode. In Super Power, each player chooses a card.

Rooms try a direct PeerJS connection for lower latency and fall back to EMQX’s public MQTT broker. Connection services may receive network addresses. Relay messages are public, so do not put personal information in them. Public services may be unavailable. The match label shows Direct or Relay and the measured round-trip time. Keep the host tab open while playing. Leaving the room ends the match for both players.

Your paddle moves locally before the host responds. Movement and state updates run up to 60 times per second, while power activations and other match events use reliable delivery. A direct connection usually gives the best response.

## Court and goals

Both paddles can move anywhere on the court. Only the illuminated centre opening at each end scores. The rest of each end wall bounces the ball back. The first to seven points wins. Goal replays can be skipped.

## Super Power

Choose **Super Power** at setup to draw three cards. The initial tier weights per draw are Normal 57.75%, Rare 25%, Epic 12%, Legendary 4%, Mythic 1% and Transcendent 0.25%. Cards are drawn without replacement, so later draws can have different odds. The feature buttons guarantee the corresponding card appears.

In local Super Power matches, the CPU equips and activates its own card. Its power appears in the match label. Hard CPUs choose the highest rarity from three draws and react more quickly.

**Zoltraak** is legendary. Choose **Feature Zoltraak** to guarantee its card appears. Hold Space or the power button to grow the magic circle while standing still. Release after at least 0.18 seconds to cast a forward beam. Longer charges widen the beam up to 2.5 seconds. An opponent hit by the beam cannot return for 15 seconds. The power has a 25-second cooldown.

**Celestial Dominion** is Mythic. Activate it with Space to freeze the opponent for six seconds. Your paddle grows, the ball slows and your goal is guarded for ten seconds. The power has a 40-second cooldown.

**Cataclysm** is the only Transcendent power. Activate it with Space to lock in an instant victory. Both players look skyward as a meteor descends and transforms the arena in a seven-second cinematic. The CPU can draw and activate it as well. Choose **Feature Cataclysm** to guarantee its card appears.

With **Limitless**, block five goals using the barrier to unlock **Domain Expansion**. Activate it with Space to freeze the CPU for seven seconds. The frozen paddle displays holographic equations.

## Options

Settings control music, sound effects, particles, reduced motion and volume. Customisation controls paddle colour, style and ball trail. Reduced motion shortens goal replays.

## Development

The game uses HTML, CSS, Canvas and JavaScript. Run **node core.test.js**, **node room-core.test.js**, **node netcode.test.js** and **node room-link.test.js** to check the physics and room flow. Add **--live** to the room-link test to test the public relay. MQTT.js and PeerJS are included under their MIT licenses in MQTT-LICENSE.md and PEERJS-LICENSE.txt.
