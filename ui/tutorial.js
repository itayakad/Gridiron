// The coach's walkthrough. say() waits for Next, act() waits for you to tap the highlighted thing.
import {arrow,dots,mask} from './art.js';

export async function teach({scene,say,act,played,onResult}){
  const them=s=>`.p.rival[data-s=${s}]`,you=s=>`.p.you[data-s=${s}]`,play=id=>`#main [data-play=${id}]`;

  await say("Welcome, coach! I'm Ray, your offensive coordinator. Let's run a drive together.");
  await say("Every snap starts in the <b>huddle</b>. The numbers are player ratings. <b>Green</b> is good for you. <b>Red</b> is bad.",'#scene');
  await say("Look here. Their tackle is only a 73, and he lines up across from Pratt, your 90 guard. Let's run right at him.",[them('DT1'),you('LG')]);
  await say(`Now your plays. The gold name is <b>who it's for</b>, and the arrow is <b>where it goes</b>. This one goes to Vale, on the ${arrow('right')} right.`,play('pa-crossers'));
  await say(`The dots are <b>how far</b> the throw goes: ${dots(1)} short, ${dots(2)} medium, ${dots(3)} long. Longer throws gain more, but they're harder to hit.`,[play('slants'),play('pa-crossers')]);
  await say(`<b>No dots</b> means it's a run. A tilted arrow ${arrow('inside right')} runs inside, at their big tackles. A flat one ${arrow('outside right')} runs outside, around the edge.`,[play('power'),play('inside-zone')]);
  await act(`Tap <b>Inside Zone</b>. It runs ${arrow('inside left')} inside left, straight at that weak tackle.`,play('inside-zone'));
  await say("Now they line up, and this tells you how. <b>Tough to pass on</b> means they brought in an extra pass defender, so there's less muscle to stop a run.",'#look');
  await say("These are your <b>three matchups</b>: your player on the left, his man on the right. Win these and you'll probably win the snap.",'.legs3');
  onResult(async()=>{
    await say("This is the call they were hiding. You never see it until the snap.",'.yours');
    await say("And this is your chance to win the snap. The ball landed in the <b>blue</b>, so you won it.",'.odds');
  });
  await act("All green. <b>Snap it!</b>",'#snap');await played();

  scene('double');
  await act(`8 yards! Now a pass. Tap <b>Slants</b>: ${dots(1)} a short throw, ${arrow('left')} to the left, to Rollins, your best receiver.`,play('slants'));
  await say("Uh oh. The <b>red D</b> means Rollins is double-teamed. Their safety slid over to help cover him.",[you('WR1'),them('S1')]);
  await say("But that safety can't be in two places. When they double one side, the <b>other side is open</b>.",'#look');
  await act("You can change the play once before the snap. Tap <b>Audible</b>.",'#audible');
  await act(`The right side is open, so find an arrow pointing ${arrow('right')} right. <b>PA Crossers</b> is a long throw to Vale.`,play('pa-crossers'));
  await say("That took <b>5 seconds</b> off the play clock. Do it too late and you risk a flag.",'#clock');
  await act("Much better. <b>Snap it!</b>",'#snap');await played();

  scene('trap');
  await act("27 yards! Now, a trap. <b>Heavy</b> brings on your big blockers, so they'll expect a run. Tap <b>PA Boot</b>: Heavy, but its two dots mean it's a medium pass.",play('pa-boot'));
  await say("They took the bait! <b>Stacked</b> means extra muscle against the run, and their safety came <b>up front</b>. That leaves the pass open.",'#look');
  await act("<b>Snap it!</b>",'#snap');await played();

  scene('stop');
  await say("Touchdown! I'm Marge, and I run your <b>defense</b>. Here, they line up first. <b>Heavy offense</b> means big blockers, so expect a run.",'#look');
  await say("On defense, each card shows <b>what the call covers</b>. <b>Green</b> is covered. <b>Red</b> is open.",play('three-deep'));
  await say("The bottom row is <b>runs</b>. Above it are short, medium and long throws. No call covers everything.",play('three-deep'));
  await act("You expect a run, so you want <b>green on the bottom</b>. Tap <b>Three Deep</b>.",play('three-deep'));
  await say("Now the real field is colored in: runs up by the line, long throws back by you. That red is a risk, but we're <b>betting on a run</b>.",'#scene');
  await act("Good enough. Tap <b>Ready</b>.",'#snap');await played();

  scene('pick');
  await say("Stuffed! Now it's 2nd and 13, and they're in <b>Spread</b>, with lots of receivers. They need a big pass.",['#look','#down']);
  await say(`One more thing. A mask ${mask()} means a <b>disguise</b>: your safety shows one look, then moves at the snap. It can fool their quarterback, but he gets there late.`,play('sim-pressure'));
  await act("No need for tricks here. You want <b>green at the top</b>, against the long throw. Tap <b>Cover 4</b>.",play('cover-4'));
  await act("Tap <b>Ready</b>.",'#snap');await played();

  await say("Intercepted! That's the game: <b>pick, read, adjust</b>. I rigged this one, though. Real rivals study you, so mix up your calls.",null,'Finish');
}
