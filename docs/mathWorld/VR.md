# The campus in VR

The headset level is `ucscCampus`, "UC Santa Cruz (VR)" in the Atlas: the first, lighter campus scene, with its older model of McHenry Library. When a headset is available MathWorld starts there. The detailed library with Dead Central and the Mathematics floor is `mchenryLibrary` in the real-data city, which has no VR mode yet.

The first VR experience covers the exterior of McHenry Library and the surrounding courtyard. Open MathWorld in a WebXR-compatible headset browser using HTTPS (or `localhost` on the headset), and choose **Enter VR** on the welcome screen. From desktop play, travel to UC Santa Cruz (VR), pause and choose **Enter VR**. A headset browser must support the WebXR `immersive-vr` session and `local-floor` reference space.

- Move with the left stick; turn in increments with the right stick.
- Point a controller at the ground and press the trigger to teleport, or point at a nearby landmark and press the trigger to read about it. Press a trigger to dismiss a card.
- Use the headset's system menu to leave VR. Desktop play returns to the pause menu at your last position.

This is an exterior pilot: the atlas, other destinations, and building interiors remain available in desktop mode. Room-scale head movement is provided by the headset; joystick movement and teleport use the existing campus collision checks. Dynamic shadows are disabled during VR and restored afterward to reduce rendering cost. Actual headset comfort, frame rate, tracking, and controller behavior need on-device testing.

For local development, `python3 -m http.server 8000` serves the directory at `http://localhost:8000/`. Plain HTTP at a computer's LAN address generally is not a secure context for a separate headset; use HTTPS or run the server on the headset's localhost.
