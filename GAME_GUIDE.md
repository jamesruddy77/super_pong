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

Rooms use EMQX’s public MQTT broker to relay game updates. Messages are public, so do not put personal information in them. The broker is intended for testing and may be unavailable. Keep the host tab open while playing. Leaving the room ends the match for both players.

## Court and goals

Both paddles can move anywhere on the court. Only the illuminated centre opening at each end scores. The rest of each end wall bounces the ball back. The first to seven points wins. Goal replays can be skipped.

## Super Power

Choose **Super Power** at setup to draw three cards. Normal, Rare, Epic and Legendary cards have different draw weights. **Feature Fireball** guarantees the Epic Super Fireball card appears.

With **Limitless**, block five goals using the barrier to unlock **Domain Expansion**. Activate it with Space to freeze the CPU for seven seconds. The frozen paddle displays holographic equations.

## Options

Settings control music, sound effects, particles, reduced motion and volume. Customisation controls paddle colour, style and ball trail. Reduced motion shortens goal replays.

## Development

The game uses HTML, CSS, Canvas and JavaScript. Run **node core.test.js**, **node room-core.test.js** and **node room-link.test.js** to check the physics and room flow. Add **--live** to the room-link test to test the public relay. MQTT.js is included under its MIT license in MQTT-LICENSE.md.
