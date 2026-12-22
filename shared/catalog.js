// Each group of three concepts forms a module.
export const catalog = [
  [
    /python/i,
    "Python Fundamentals",
    "Getting started|Working with collections|Control flow|Reusable programs",
    `Variables|A name refers to a value. Assigning a new value changes what the name refers to.|price = 12
Strings|Quotes enclose text. Use an f-string to insert values inside braces.|name = "Ada"; print(f"Hi {name}")
Numbers|Division with / returns a float. Use // for floor division and % for the remainder.|print(17 // 5, 17 % 5)
Lists|A list keeps items in order. Index zero selects the first item.|colors = ["red","blue"]; print(colors[0])
Dictionaries|A dictionary maps unique keys to values. Use get to give missing keys a default.|scores = {"Ada": 5}; print(scores.get("Sam",0))
Sets|Sets remove duplicates and support membership tests. Their order is unspecified.|print(len(set([1,1,2])))
Conditions|An if statement executes its indented suite only when the condition is truthy.|if 3 > 2: print("greater")
For loops|A for loop binds each item in an iterable to a name in turn.|for n in range(3): print(n)
Comprehensions|A list comprehension transforms each item and can filter inputs with an if clause.|print([x*x for x in range(6) if x%2])
Functions|A function groups instructions behind a name. Return sends a result to the caller.|def double(x): return 2*x
Exceptions|A matching except clause recovers from a specific failure. Keep the protected operation narrow.|try: int("a")\\nexcept ValueError: print("Invalid")
Testing|An assertion compares actual behavior with an expectation and raises an error on failure.|assert sum([2,3]) == 5`,
  ],
  [
    /react|hooks/i,
    "Mastering React Hooks",
    "State basics|Effects and refs|Composing hooks",
    `Hook rules|Call hooks at the top level of a component or custom hook so their order stays stable.|const [open,setOpen] = useState(false)
State snapshots|Each render sees a snapshot. Calling a setter requests another render.|setOpen(true)
Updater functions|An updater receives pending state, so multiple updates compose correctly.|setCount(n => n + 1)
Effects|Effects synchronize a component with an external system after a commit.|useEffect(() => { document.title = title }, [title])
Dependencies|Include reactive values read by the effect so it runs when they change.|useEffect(() => { console.log(id) }, [id])
Cleanup|Return a function to release a subscription before resynchronization or unmount.|useEffect(() => { const id = setInterval(tick,1000); return () => clearInterval(id) }, [tick])
Refs|A ref retains a mutable value across renders. Writing current does not trigger a render.|const input = useRef(null)
Derived data|Compute values from existing props or state during render to avoid redundant state.|const total = items.reduce((a,b) => a+b,0)
Custom hooks|Extract repeated stateful logic into a function beginning with use. Each call has independent state.|function useOpen(){ return useState(false) }`,
  ],
  [
    /design|figma|\bux\b/i,
    "UI/UX Design Essentials",
    "User research|Visual design|Prototyping and testing",
    `Interviews|Ask about recent behavior to uncover concrete obstacles.|Ask someone to describe their last checkout.
Observation|Watch a task unfold before proposing changes.|Record where a shopper pauses.
Journey maps|Connect actions to goals and friction at each step.|Map discovery through payment.
Hierarchy|Size and contrast establish a reading order.|Give the primary action the strongest contrast.
Spacing|Proximity suggests a relationship between elements.|Place labels closer to their inputs than to adjacent fields.
Typography|A consistent type scale makes headings and body text distinguishable.|Compare a 24 pixel heading with 16 pixel copy.
Wireframes|Low fidelity layouts let you test structure early.|Sketch two cart layouts on paper.
Prototypes|Link screens to simulate a complete interaction.|Connect the cart to checkout and confirmation.
Usability tests|Give a realistic task without hints and observe completion.|Ask a participant to order one item and note errors.`,
  ],
  [
    /photo/i,
    "Photography Basics",
    "Exposure|Composition|Light and editing",
    `Aperture|A lower f-number gives a wider aperture and can reduce depth of field.|Compare portraits at f/2 and f/8.
Shutter speed|Short exposures freeze motion while longer ones show blur.|Photograph water at two shutter speeds.
ISO|Increasing ISO brightens the rendered image at fixed exposure but noise may become visible.|Compare shadow detail at ISO 100 and 1600.
Framing|The edges of a frame determine which context survives.|Crop distractions near a portrait.
Leading lines|Converging lines direct attention toward a subject.|Frame a path ending at a tree.
Balance|Visual weight depends on contrast and size.|Offset a large shadow with a small bright subject.
Direction|Side lighting reveals texture through shadows.|Move a lamp beside a textured object.
White balance|A neutral reference helps correct color casts.|Compare a white wall under two bulbs.
Editing|Small tonal adjustments preserve detail.|Lower highlights and inspect the sky.`,
  ],
];
