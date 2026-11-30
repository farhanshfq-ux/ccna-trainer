/* courses2.js: more "from zero" courses, aimed at the placement test's weak spots, and the logic that
   picks what to study next from the placement result. Same style as the subnetting course:
   one idea per chapter, then a question you must get right before moving on. */
(function (A) {
  "use strict";
  var h = A.h, C = A._course, p = C.p, ul = C.ul, ol = C.ol, key = C.key, table = C.table, ask = C.ask;
  function cli(text, title) { return A.exhibit(text, title); }
  function sum(items) { return [p("The whole course in a few lines:"), ul(items), key("Then do a quiz on this topic from the Practise tab. Getting questions right a few days later is what makes it stick.")]; }

  /* ---------- Trunks and DTP (2.1) ---------- */
  var TRUNK = [
    { t: "Access ports and trunk ports", make: function (g) { return [
      p("Every switch port works in one of two ways."),
      ul(["Access port: carries ONE VLAN. It is for an end device: a PC, printer, server, camera.", "Trunk port: carries MANY VLANs over one cable. It is for links between switches, and up to a router, firewall or access point."]),
      p("Without trunks, two switches sharing VLANs 10, 20 and 30 would need three cables between them, one per VLAN. A trunk does it with one."),
      key("You already set these in Meraki: a port is either type Access with one VLAN number, or type Trunk with a native VLAN and a list of allowed VLANs. Cisco IOS is the same idea with commands."),
      ask(g, "The link between two switches must carry VLANs 10, 20 and 30. What type of port do you need at each end?", ["Trunk", ["Access", "An access port carries only one VLAN."], ["One access port per VLAN", "That works, but it wastes two extra cables and ports. A trunk carries them all."]], "A trunk carries many VLANs over one link."),
      ask(g, "A printer is plugged into a switch. What type should its port be?", ["Access", ["Trunk", "A printer belongs to one VLAN and does not understand VLAN tags."]], "End devices sit in one VLAN, so they get an access port.")]; } },
    { t: "How a trunk labels traffic (802.1Q)", make: function (g) { return [
      p("When a frame goes out of a trunk, the switch adds a small tag to it saying which VLAN it belongs to. The switch at the other end reads the tag, takes it off, and puts the frame into that VLAN."),
      p("The tag is defined by the standard 802.1Q (often written dot1q). It holds the VLAN number, so VLANs can go from 1 to 4094. Cisco's old ISL method is gone; the exam only uses 802.1Q."),
      h("h2", { text: "The native VLAN" }),
      p("One VLAN on a trunk is sent WITHOUT a tag: the native VLAN. Any untagged frame arriving on a trunk is put into it. By default it is VLAN 1."),
      p("Both ends must use the same native VLAN. If SW1 says native 1 and SW2 says native 99, an untagged frame leaving VLAN 1 on SW1 lands in VLAN 99 on SW2. Traffic leaks between VLANs. CDP notices and logs %CDP-4-NATIVE_VLAN_MISMATCH."),
      ask(g, "On an 802.1Q trunk, which VLAN's frames are sent without a tag?", ["The native VLAN", ["VLAN 4094", "Nothing special happens to 4094."], ["All of them", "Then the far switch could not tell the VLANs apart."], ["The voice VLAN", "Voice frames are tagged."]], "Only the native VLAN goes untagged. It is VLAN 1 unless you change it."),
      ask(g, "SW1's trunk has native VLAN 1. SW2's end has native VLAN 99. What happens?", ["The trunk comes up, but untagged traffic crosses between VLAN 1 and VLAN 99, and CDP logs a native VLAN mismatch", ["The trunk will not come up at all", "It does come up. That is what makes this fault sneaky."], ["Nothing. The native VLAN only matters on routers", "It matters on every 802.1Q trunk."]], "A native VLAN mismatch leaks traffic between two VLANs. CDP is usually how you spot it.")]; } },
    { t: "DTP: ports agreeing to trunk", make: function (g) { return [
      p("DTP (Dynamic Trunking Protocol) is Cisco's way of letting two switch ports decide between themselves whether to become a trunk. Each port is set to one of four modes:"),
      table(["Mode", "What it does"], [["access", "Never a trunk"], ["trunk", "Always a trunk"], ["dynamic desirable", "Asks the other end to trunk"], ["dynamic auto", "Waits to be asked. Never asks"]]),
      p("A trunk forms when someone asks and the other side agrees. Two auto ports both wait, nobody asks, and the link stays an access link."),
      table(["Side A", "Side B", "Result"], [["auto", "auto", "access"], ["auto", "desirable", "trunk"], ["desirable", "desirable", "trunk"], ["trunk", "auto or desirable", "trunk"], ["trunk", "trunk", "trunk"], ["access", "trunk", "broken: do not do this"]]),
      key("Many Cisco access switches default to dynamic auto. So two brand-new switches cabled together do NOT trunk until you set one side."),
      ask(g, "Both ends are 'switchport mode dynamic auto'. What does the link become?", ["An access link (no trunk)", ["A trunk", "Auto never asks. With both sides waiting, nothing is agreed."], ["An EtherChannel", "DTP has nothing to do with EtherChannel."]], "Both sides wait to be asked, so no trunk forms."),
      ask(g, "One end is dynamic desirable, the other dynamic auto. What does the link become?", ["A trunk", ["An access link", "Desirable asks, and auto agrees when asked."], ["Err-disabled", "Nothing is shut down here."]], "Desirable asks, auto says yes."),
      ask(g, "One end is 'switchport mode trunk', the other dynamic auto. What happens?", ["A trunk forms", ["An access link", "Trunk mode still sends DTP messages, and auto agrees."]], "A trunk port still sends DTP, so an auto port agrees and trunks.")]; } },
    { t: "The commands, and checking them", make: function (g) { return [
      p("Best practice is not to leave it to DTP. Set every port to access or trunk yourself, and turn DTP off. An attacker can otherwise talk a dynamic port into becoming a trunk and reach every VLAN (VLAN hopping)."),
      cli("interface GigabitEthernet0/1\n switchport trunk encapsulation dot1q   (only on switches that also support ISL)\n switchport mode trunk\n switchport nonegotiate\n switchport trunk native vlan 99\n switchport trunk allowed vlan 10,20,30", "A hard-set trunk"),
      ul(["switchport nonegotiate stops DTP messages on that port.", "switchport trunk allowed vlan 10,20,30 REPLACES the list. To add one VLAN later, use: switchport trunk allowed vlan add 40. Forgetting the word add wipes the other VLANs off the trunk, a classic outage."]),
      cli("SW1# show interfaces trunk\nPort      Mode   Encapsulation  Status    Native vlan\nGi0/1     on     802.1q         trunking  99\n\nPort      Vlans allowed on trunk\nGi0/1     10,20,30", "Checking it"),
      p("show interfaces Gi0/1 switchport is the other one to know. It shows the Administrative Mode (what you set) and the Operational Mode (what the port is actually doing)."),
      ask(g, "A trunk allows VLANs 10,20,30. You need to add VLAN 40 without breaking anything. Which command?", ["switchport trunk allowed vlan add 40", ["switchport trunk allowed vlan 40", "Without add, this replaces the list: 10, 20 and 30 stop working."], ["switchport access vlan 40", "That is for an access port."]], "The word add keeps the existing VLANs and appends 40."),
      ask(g, "Which command lists every trunk on a switch with its native VLAN and allowed VLANs?", ["show interfaces trunk", ["show vlan brief", "show vlan brief lists access ports per VLAN. Trunk ports do not appear in it."], ["show ip interface brief", "That shows IP addresses and up/down state."]], "show interfaces trunk is the trunk command.")]; } },
    { t: "Trunks in a few lines", make: function () { return sum(["Access port: one VLAN, for end devices. Trunk: many VLANs, between switches and up to routers, firewalls and APs.", "802.1Q tags each frame with its VLAN. The native VLAN (default 1) goes untagged and must match at both ends.", "DTP: desirable asks, auto waits. auto + auto = no trunk.", "Best practice: switchport mode trunk plus switchport nonegotiate.", "allowed vlan add 40, never allowed vlan 40, when adding.", "Check with show interfaces trunk."]); } }
  ];

  /* ---------- EtherChannel (2.1) ---------- */
  var ETHER = [
    { t: "Why bundle links together", make: function (g) { return [
      p("Two switches are joined by two cables for more speed and a spare. Spanning tree sees two paths between the same switches, which is a loop, so it blocks one of them. You paid for two links and use one."),
      p("EtherChannel fixes this. It bundles up to 8 physical links into ONE logical link called a port-channel (Po1, Po2...). Spanning tree sees a single link, so nothing is blocked. Both cables carry traffic, and if one fails the rest carry on without spanning tree having to do anything."),
      key("Traffic is shared out per conversation, not per packet. The switch hashes addresses (MAC or IP) to pick a cable for each flow. So one big download uses one cable: two 1 Gbps links give 2 Gbps in total, but any single flow still tops out at 1 Gbps."),
      ask(g, "Two 1 Gbps links join two switches with NO EtherChannel. What does spanning tree do?", ["Blocks one link, so only 1 Gbps is used", ["Uses both, giving 2 Gbps", "Two parallel links are a loop to spanning tree, so one is blocked."], ["Shuts both down", "It keeps one path open."]], "Without EtherChannel, one of the two links sits blocked."),
      ask(g, "With the two links bundled into an EtherChannel, what is the fastest a single file copy between two PCs can go?", ["1 Gbps", ["2 Gbps", "One flow is hashed onto one cable."], ["500 Mbps", "The flow gets a whole cable, not half of each."]], "Each flow uses one member link, so a single copy gets up to one link's speed.")]; } },
    { t: "Three ways to form one", make: function (g) { return [
      table(["Method", "Who made it", "Modes"], [["LACP", "Open standard (802.3ad)", "active (asks), passive (waits)"], ["PAgP", "Cisco only", "desirable (asks), auto (waits)"], ["Static", "No protocol", "on (no asking, just bundles)"]]),
      p("It is the same rule as DTP: someone has to ask."),
      table(["Side A", "Side B", "Bundle?"], [["active", "active", "yes"], ["active", "passive", "yes"], ["passive", "passive", "NO"], ["desirable", "desirable or auto", "yes"], ["auto", "auto", "NO"], ["on", "on", "yes"], ["on", "anything else", "NO"], ["LACP mode", "PAgP mode", "NO"]]),
      key("Meraki switches call this a link Aggregate, and it uses LACP."),
      ask(g, "Both switches have 'channel-group 1 mode passive' on their member ports. What happens?", ["No EtherChannel forms. Both sides wait for the other", ["An LACP EtherChannel forms", "Passive only answers. With nobody asking, nothing is agreed."], ["A PAgP EtherChannel forms", "Passive is an LACP mode."]], "passive + passive is the LACP version of auto + auto."),
      ask(g, "SW1 uses mode on, SW2 uses mode active. Does a bundle form?", ["No", ["Yes, using LACP", "on sends no LACP at all, so SW2's question is never answered."], ["Yes, using PAgP", "Neither side is running PAgP."]], "on only works with on at the other end."),
      ask(g, "Which EtherChannel protocol is the open standard that works with other vendors' switches?", ["LACP", ["PAgP", "PAgP is Cisco only."], ["DTP", "DTP is for trunking, and Cisco only."]], "LACP is IEEE 802.3ad.")]; } },
    { t: "Configuring and checking it", make: function (g) { return [
      cli("interface range GigabitEthernet0/1 - 2\n channel-group 1 mode active\n!\ninterface Port-channel1\n switchport mode trunk", "LACP bundle of two ports"),
      p("All member ports must match, or the odd one out is suspended:"),
      ul(["Same speed and duplex.", "Same switchport mode (all access or all trunk).", "Same access VLAN, or the same native VLAN and allowed VLANs if trunking."]),
      cli("SW1# show etherchannel summary\nFlags:  D - down   P - bundled in port-channel\n        I - stand-alone   s - suspended\n        S - Layer2   U - in use\n\nGroup  Port-channel  Protocol  Ports\n1      Po1(SU)       LACP      Gi0/1(P)  Gi0/2(s)", "Checking it"),
      p("Read the letters: Po1(SU) is a Layer 2 channel in use. Gi0/1(P) is bundled. Gi0/2(s) is suspended."),
      ask(g, "In the output above, why is Gi0/2 marked (s)?", ["Its settings do not match the other member, for example a different speed or VLAN", ["It is the backup link and will take over if Gi0/1 fails", "EtherChannel has no standby link in this setup. (s) means suspended."], ["It is the best link in the bundle", "(P) means bundled. (s) means it was left out."]], "Suspended almost always means a mismatch between member ports."),
      ask(g, "Which command shows every port-channel, its protocol and the state of each member port?", ["show etherchannel summary", ["show interfaces trunk", "That shows trunks, not bundles."], ["show spanning-tree", "Spanning tree shows Po1 as one port, but not its members' state."]], "show etherchannel summary is the one.")]; } },
    { t: "EtherChannel in a few lines", make: function () { return sum(["Up to 8 links act as one port-channel. Spanning tree blocks nothing, and a cable failure is absorbed.", "Traffic is spread per flow, so one flow gets one link's speed.", "LACP (open): active / passive. PAgP (Cisco): desirable / auto. Static: on.", "passive + passive and auto + auto: no bundle. on only works with on.", "Members must match speed, duplex, mode and VLANs, or they show (s) suspended.", "Check with show etherchannel summary: (P) bundled, (s) suspended, (SU) in use."]); } }
  ];

  /* ---------- Spanning tree (2.5) ---------- */
  var STP = [
    { t: "Why a loop takes a network down", make: function (g) { return [
      p("Switches send a broadcast out of every port except the one it came in on. Join three switches in a triangle and a single broadcast goes round and round forever, and copies itself at every switch. Within seconds the links are full (a broadcast storm), the MAC tables keep changing, and the whole network stops."),
      p("An IP packet has a TTL that runs out after a number of hops. An Ethernet frame has nothing like that, so at Layer 2 a loop never ends by itself."),
      p("Spanning tree (STP) stops it. The switches talk to each other using messages called BPDUs, find every loop, and block just enough ports to leave exactly one path between any two points. If a working link fails, a blocked port opens to replace it."),
      ask(g, "Why does a Layer 2 loop not die out on its own?", ["Ethernet frames have no TTL", ["Switches remove frames after 30 seconds", "Switches have no such limit, so the frame circulates until the loop is broken."], ["Broadcasts are only sent once", "Every switch floods them again out of its other ports."]], "With no TTL, a looping frame circulates forever. That is why STP exists.")]; } },
    { t: "Electing the root bridge", make: function (g) { return [
      p("STP first picks one switch as the centre of the tree: the root bridge. Every switch has a bridge ID made of two parts:"),
      ul(["Priority: 32768 by default. With Cisco's per-VLAN spanning tree the VLAN number is added on, so in VLAN 10 the default shows as 32778, and in VLAN 1 as 32769.", "MAC address of the switch."]),
      p("The LOWEST bridge ID wins. Compare priority first. Only if the priorities are equal does the lowest MAC address decide."),
      p("You change priority in steps of 4096 (0, 4096, 8192 ... 24576, 28672, 32768). To make a switch the root on purpose:"),
      cli("spanning-tree vlan 10 priority 24576\n  or\nspanning-tree vlan 10 root primary", "Making SW2 the root for VLAN 10"),
      ask(g, "VLAN 10. SW1: priority 32778, MAC 0011.aaaa.aaaa. SW2: priority 28682, MAC 00bb.bbbb.bbbb. SW3: priority 32778, MAC 0011.1111.1111. Which is the root bridge?", ["SW2", ["SW3", "SW3 has the lowest MAC, but MAC only matters when priorities tie. 28682 beats 32778."], ["SW1", "SW1 loses on priority, and would lose to SW3 on MAC as well."]], "Lowest priority wins first. 28682 is lower than 32778."),
      ask(g, "Two switches both have priority 32769. SW-A's MAC is 0019.0000.0001, SW-B's is 0019.0000.0002. Which is root?", ["SW-A (the lower MAC)", ["SW-B (the higher MAC)", "Lowest wins in every STP comparison."], ["Neither until you set a priority", "STP always elects a root using the MAC as the tie-break."]], "Equal priority, so the lowest MAC decides."),
      ask(g, "Which of these is a valid STP priority value?", ["28672", ["30000", "Priority must be a multiple of 4096."], ["32778", "That is what show displays for VLAN 10 (32768 + 10). You configure 32768."]], "28672 is 7 x 4096.")]; } },
    { t: "Root ports, designated ports and the blocked one", make: function (g) { return [
      p("Once the root is chosen, every port gets a job:"),
      ul(["On the root bridge, every port is a designated port and forwards.", "Every other switch picks ONE root port: the port with the cheapest total path to the root.", "On every link, one end is the designated port: the end closer to the root. It forwards.", "Any port that is neither a root port nor a designated port is blocked. That is the port that breaks the loop."]),
      table(["Link speed", "STP cost"], [["10 Gbps", "2"], ["1 Gbps", "4"], ["100 Mbps", "19"], ["10 Mbps", "100"]]),
      p("Costs add up along the path. If two paths cost the same, the switch picks the path through the neighbour with the lowest bridge ID, then the lowest port number."),
      ask(g, "SW3 can reach the root directly over a 100 Mbps link, or through SW2 over two 1 Gbps links. Which path does it use?", ["Through SW2, total cost 8", ["The direct link, because it is one hop", "STP counts cost, not hops. 19 is more than 4 + 4."], ["Both, sharing the load", "STP keeps one path and blocks the other."]], "Direct is 19. Through SW2 is 4 + 4 = 8. Lowest cost wins."),
      ask(g, "On the root bridge itself, what role do its working ports have?", ["Designated (all forwarding)", ["Root ports", "The root bridge has no root port. It is the root."], ["Blocked", "The root never blocks its own ports."]], "Every port on the root bridge is designated.")]; } },
    { t: "Rapid PVST+", make: function (g) { return [
      p("Cisco switches run one spanning tree per VLAN (PVST+), so a different switch can be root for different VLANs. The modern version is Rapid PVST+, based on RSTP (802.1w). It recovers from a failure in about a second instead of 30 to 50."),
      table(["", "Classic STP", "RSTP"], [["Port states", "blocking, listening, learning, forwarding", "discarding, learning, forwarding"], ["Blocked port's role", "blocking (non-designated)", "alternate (a spare path to the root)"], ["Recovery", "30 to 50 seconds", "about 1 to 2 seconds"]]),
      p("RSTP roles: root, designated, alternate (a spare route to the root) and backup (a spare to the same link, rare)."),
      ask(g, "Which of these is NOT an RSTP port state?", ["Listening", ["Discarding", "Discarding is an RSTP state."], ["Learning", "Learning exists in both."], ["Forwarding", "Forwarding exists in both."]], "RSTP merged blocking and listening into discarding."),
      ask(g, "In RSTP, what is a port called that is blocked but ready to become the root port if the current one fails?", ["Alternate", ["Backup", "Backup is a spare for the same link segment, not for the path to the root."], ["Designated", "Designated ports forward."]], "Alternate = a pre-chosen replacement for the root port.")]; } },
    { t: "Protecting the edge: PortFast, BPDU guard, root guard", make: function (g) { return [
      ul(["PortFast: a port for an end device skips the waiting states and forwards straight away. Use it only on ports to PCs, printers, servers, phones and APs.", "BPDU guard: if a BPDU arrives on the port (meaning a switch has been plugged in), the port shuts itself down: err-disabled.", "Root guard: on ports where the root must never appear. If a better BPDU arrives, the port goes root-inconsistent (blocked) until it stops.", "Loop guard: stops a port that has stopped receiving BPDUs from wrongly starting to forward."]),
      cli("interface GigabitEthernet0/5\n spanning-tree portfast\n spanning-tree bpduguard enable\n!\n! or for every access port at once:\nspanning-tree portfast default\nspanning-tree portfast bpduguard default", "PortFast and BPDU guard"),
      p("To bring an err-disabled port back, remove the cause (unplug the switch), then shutdown and no shutdown on the port. errdisable recovery can also bring it back on a timer."),
      key("Meraki has these on each switch port as 'STP guard': Disabled, Root guard, BPDU guard or Loop guard. The Server port in your own screenshot shows STP guard Disabled."),
      ask(g, "An access port has PortFast and BPDU guard. A member of staff plugs a second managed switch into it. What happens?", ["The port receives a BPDU and goes err-disabled", ["The new switch becomes the root bridge", "BPDU guard shuts the port before that can happen."], ["Nothing. PortFast lets it forward straight away", "PortFast does, but BPDU guard reacts to the switch's BPDUs."], ["The port moves to the alternate role", "BPDU guard shuts the port. It does not change its role."]], "That is exactly what BPDU guard is for."),
      ask(g, "How do you bring that port back once the switch is removed?", ["shutdown, then no shutdown on the port", ["no spanning-tree bpduguard enable", "That removes the protection. The port also stays down until it is bounced."], ["clear mac address-table", "The MAC table has nothing to do with err-disabled."]], "Bouncing the port clears err-disabled (or let errdisable recovery do it).")]; } },
    { t: "Spanning tree in a few lines", make: function () { return sum(["Ethernet frames have no TTL, so loops never end by themselves. STP blocks ports to leave one path.", "Root bridge: lowest bridge ID. Priority first (default 32768 + VLAN), lowest MAC only to break a tie. Priority goes in steps of 4096.", "Root port: cheapest path to the root. Costs: 1 Gbps 4, 100 Mbps 19, 10 Gbps 2.", "RSTP states: discarding, learning, forwarding. A spare path to the root is an alternate port.", "PortFast for end devices. BPDU guard err-disables the port if a switch appears. Root guard blocks a would-be root.", "Fix err-disabled: remove the cause, then shutdown / no shutdown."]); } }
  ];

  /* ---------- Voice VLAN (2.2) ---------- */
  var VOICE = [
    { t: "A phone and a PC on one cable", make: function (g) { return [
      p("A Cisco IP phone has a small switch built into it. The PC plugs into the back of the phone, and the phone plugs into the wall. So one switch port has two devices behind it, and they should be in different VLANs: data for the PC, voice for the phone."),
      ul(["The phone puts an 802.1Q tag on its voice frames (the voice VLAN) and marks them as high priority, so calls stay clear.", "The PC's frames pass through the phone untagged, so the switch puts them in the normal access (data) VLAN.", "The switch tells the phone which voice VLAN to use, through CDP (or LLDP-MED for other makes)."]),
      p("The port is still configured as an access port, not a trunk. Cisco just allows one extra, tagged voice VLAN on it."),
      ask(g, "How do the PC's frames reach the switch?", ["Untagged, so they go into the data (access) VLAN", ["Tagged with the voice VLAN", "Only the phone's own voice frames are tagged."], ["Tagged with the data VLAN", "The PC knows nothing about VLANs and sends untagged frames."]], "Untagged means the access VLAN."),
      ask(g, "How does a Cisco phone learn which voice VLAN to tag with?", ["CDP from the switch", ["DHCP option 150", "Option 150 gives the phone its TFTP server, not its VLAN."], ["It always uses VLAN 1", "It uses whatever the switch tells it."]], "CDP carries the voice VLAN to the phone.")]; } },
    { t: "The configuration", make: function (g) { return [
      cli("interface GigabitEthernet0/5\n switchport mode access\n switchport access vlan 10\n switchport voice vlan 20\n spanning-tree portfast", "Data VLAN 10, voice VLAN 20"),
      p("The phone is usually powered by the switch over the same cable (PoE). Standards: 802.3af up to 15.4 W, 802.3at (PoE+) up to 30 W, 802.3bt up to 60 or 90 W."),
      p("Check it with show interfaces Gi0/5 switchport. It shows Access Mode VLAN: 10 and Voice VLAN: 20."),
      key("Your own Server port screenshot shows exactly this in Meraki: type Access, VLAN 102, voice VLAN 104."),
      ask(g, "A desk has a Cisco phone with a PC behind it. Data is VLAN 10, voice is VLAN 20. Which configuration is right?", ["switchport mode access / switchport access vlan 10 / switchport voice vlan 20", ["switchport mode access / switchport access vlan 20 / switchport voice vlan 10", "Swapped: the PC would end up in the voice VLAN."], ["switchport mode trunk / switchport trunk allowed vlan 10,20", "Making a desk port a trunk is not how voice VLANs are done, and it is not the exam answer."], ["switchport access vlan 10,20", "An access VLAN is a single number."]], "Access VLAN for the PC's data, voice VLAN for the phone."),
      ask(g, "Which command shows a port's access VLAN and voice VLAN together?", ["show interfaces Gi0/5 switchport", ["show vlan brief", "show vlan brief does not show the voice VLAN on the port clearly."], ["show cdp neighbors", "That shows the phone is there, not the port's VLANs."]], "show interfaces ... switchport shows both.")]; } },
    { t: "Voice VLANs in a few lines", make: function () { return sum(["Phone plugs into the switch, PC plugs into the phone.", "switchport mode access, switchport access vlan (data), switchport voice vlan (voice).", "The phone tags voice frames. The PC's frames are untagged and land in the data VLAN.", "The phone learns the voice VLAN from CDP (or LLDP-MED).", "PoE: af 15.4 W, at 30 W, bt 60 to 90 W."]); } }
  ];

  /* ---------- IPv6 addresses (1.4) ---------- */
  var V6 = [
    { t: "Reading an IPv6 address", make: function (g) { return [
      p("An IPv6 address is 128 bits, four times longer than IPv4. It is written as 8 groups of 4 hex digits, separated by colons. Hex digits are 0 to 9 and a to f."),
      cli("2001:0db8:0000:0a00:0000:0000:0000:0001\n  group: 1    2    3    4    5    6    7    8", "8 groups of 4"),
      p("On a normal LAN the prefix is /64: the first 4 groups are the network, the last 4 groups are the device (the interface ID)."),
      ask(g, "How many groups does a full IPv6 address have?", ["8", ["4", "That is IPv4's four numbers."], ["16", "There are 16 bytes, but they are written as 8 groups of two bytes each."]], "8 groups of 16 bits makes 128 bits."),
      ask(g, "On a /64, which part is the interface ID?", ["The last 4 groups", ["The first 4 groups", "The first 64 bits are the network prefix."], ["The last group only", "/64 leaves 64 bits, which is 4 groups."]], "128 minus 64 leaves 64 bits: the last four groups.")]; } },
    { t: "Shortening: the two rules", make: function (g) { return [
      ol(["In each group, drop the zeros at the FRONT. 0db8 becomes db8. 0000 becomes 0. 0a00 becomes a00. Never drop zeros at the END of a group: a00 is not a.", "Replace ONE run of groups that are all zero with ::. Use it on the longest run. If two runs are the same length, use it on the first. You may use :: only once in an address."]),
      cli("2001:0db8:0000:0a00:0000:0000:0000:0001\nRule 1:  2001:db8:0:a00:0:0:0:1\nRule 2:  2001:db8:0:a00::1", "Worked example"),
      p("Why only once? To expand the address, a device counts the groups it can see and fills :: with enough zero groups to make 8. With two :: it could not tell how many go in each."),
      ask(g, "What is the correct shortest form of 2001:0db8:0000:0a00:0000:0000:0000:0001?", ["2001:db8:0:a00::1", ["2001:db8::a00::1", ":: twice is illegal. Nobody could tell how many zero groups each one hides."], ["2001:db8:0:a::1", "a00 keeps its trailing zeros. Only leading zeros are dropped."], ["2001:db8::a00:0:0:0:1", "The :: must go on the longest run of zero groups: the three at the end, not the single one."]], "Leading zeros gone, then :: replaces the longest run of zero groups (groups 5 to 7)."),
      ask(g, "Shorten 2001:0db8:0000:0000:0001:0000:0000:0001", ["2001:db8::1:0:0:1", ["2001:db8:0:0:1::1", "Both runs are two groups long. When they tie, :: goes on the first one."], ["2001:db8::1::1", ":: can only appear once."]], "Two runs of the same length: use :: on the first."),
      ask(g, "fe80::1 is written with 2 groups showing. How many zero groups does the :: hide?", ["6", ["2", "8 groups minus the 2 you can see."], ["1", "Then the address would only be 3 groups long."]], "8 minus 2 = 6 hidden zero groups.")]; } },
    { t: "Modified EUI-64", make: function (g) { return [
      p("A device can build its own 64-bit interface ID from its 48-bit MAC address. Three steps:"),
      ol(["Split the MAC in half: 0050.56 | ab.cdef", "Put fffe in the middle: 0050.56ff.feab.cdef", "Flip the 7th bit of the first byte. In practice: look at the SECOND hex digit and swap it using 0 ↔ 2, 1 ↔ 3, 4 ↔ 6, 5 ↔ 7, 8 ↔ a, 9 ↔ b, c ↔ e, d ↔ f. So 00 becomes 02."]),
      cli("MAC         0050.56ab.cdef\nsplit       0050.56  |  ab.cdef\nadd fffe    0050.56ff.feab.cdef\nflip bit    0250.56ff.feab.cdef\ninterface ID  0250:56ff:feab:cdef", "Worked example"),
      ask(g, "What interface ID does modified EUI-64 make from the MAC 0050.56ab.cdef?", ["0250:56ff:feab:cdef", ["0050:56ff:feab:cdef", "The 7th bit was not flipped. 00 must become 02."], ["0250:56ab:cdef:fffe", "fffe goes in the middle, not at the end."], ["0250:56fe:ffab:cdef", "It is ff then fe, in that order."]], "Split, insert fffe, flip the bit: 00 becomes 02."),
      ask(g, "Now do one yourself: MAC 001a.2b3c.4d5e. What is the EUI-64 interface ID?", ["021a:2bff:fe3c:4d5e", ["001a:2bff:fe3c:4d5e", "Do not forget to flip: 00 becomes 02."], ["021a:2b3c:fffe:4d5e", "fffe goes exactly in the middle: after the first 6 hex digits."]], "001a2b | 3c4d5e, add fffe, flip 00 to 02.")]; } },
    { t: "The address types", make: function (g) { return [
      table(["Starts with", "Type", "Used for"], [["2 or 3 (2000::/3)", "Global unicast", "Public, routable on the internet"], ["fe80 (fe80::/10)", "Link-local", "Only on the local link. Every IPv6 interface has one"], ["fd (fc00::/7)", "Unique local", "Private, like 10.x in IPv4"], ["ff (ff00::/8)", "Multicast", "ff02::1 all nodes, ff02::2 all routers"], ["::1", "Loopback", "The device itself"]]),
      p("IPv6 has no broadcast at all. Multicast does that job."),
      ask(g, "What type of address is fe80::250:56ff:feab:cdef?", ["Link-local", ["Global unicast", "Global unicast starts with 2 or 3."], ["Multicast", "Multicast starts with ff."]], "fe80 = link-local."),
      ask(g, "Which address does a router send its Router Advertisements to, reaching every IPv6 device on the link?", ["ff02::1", ["ff02::2", "ff02::2 is all routers. Hosts send their Router Solicitations there."], ["ff:ff:ff:ff", "IPv6 has no broadcast."]], "ff02::1 = all nodes.")]; } },
    { t: "IPv6 in a few lines", make: function () { return sum(["8 groups of 4 hex digits, 128 bits. A LAN is /64: network, then a 64-bit interface ID.", "Shorten: drop LEADING zeros in each group, then one :: on the longest run of zero groups (the first if tied). Only one :: per address.", "EUI-64: split the MAC, add fffe in the middle, flip the 7th bit (00 becomes 02).", "2000::/3 global, fe80::/10 link-local, fc00::/7 unique local, ff00::/8 multicast, ::1 loopback.", "ff02::1 all nodes, ff02::2 all routers. No broadcast."]); } }
  ];

  A.COURSES.push(
    { id: "trunk", obj: ["2.1"], title: "Trunks and DTP from zero", sub: "Access and trunk ports, 802.1Q tags, the native VLAN and DTP modes", chapters: TRUNK },
    { id: "etherchannel", obj: ["2.1"], title: "EtherChannel from zero", sub: "Bundling links, LACP and PAgP modes, and reading show etherchannel summary", chapters: ETHER },
    { id: "stp", obj: ["2.5"], title: "Spanning tree from zero", sub: "Loops, the root bridge, port roles, RSTP, PortFast and BPDU guard", chapters: STP },
    { id: "voice", obj: ["2.2"], title: "Voice VLANs from zero", sub: "A phone and a PC on one switch port", chapters: VOICE },
    { id: "ipv6", obj: ["1.4"], title: "IPv6 addresses from zero", sub: "Reading, shortening, EUI-64 and the address types", chapters: V6 });

  /* ---------- what to study next, from the placement result ---------- */
  A.courseFinished = function (c) { return A.courseDone(c.id) >= c.chapters.length; };
  /* Objectives ranked weakest first: certain-but-wrong counts 3, fairly-sure-wrong 2, guessed-wrong or skipped 1, a lucky guess 1. */
  A.weakObjectives = function () {
    var p = A.LS.get("placement"), w = {};
    if (!p || !p.complete) return [];
    p.answers.forEach(function (a) {
      var s = a.correct ? (a.conf === 1 ? 1 : 0) : a.conf === 3 ? 3 : a.conf === 2 ? 2 : 1;
      if (s) w[a.objective] = (w[a.objective] || 0) + s;
    });
    return Object.keys(w).sort(function (a, b) { return w[b] - w[a] || (a < b ? -1 : 1); });
  };
  /* The first weak objective that still has an unfinished course; otherwise the weakest objective, for a quiz. */
  A.nextStudy = function () {
    var weak = A.weakObjectives(), i, c;
    for (i = 0; i < weak.length; i++) {
      c = A.COURSES.filter(function (k) { return (k.obj || []).indexOf(weak[i]) >= 0 && !A.courseFinished(k); })[0];
      if (c) return { course: c, objective: weak[i] };
    }
    return weak.length ? { objective: weak[0] } : null;
  };
  A.placementAge = function () { var p = A.LS.get("placement"); return p && p.complete ? Math.floor((Date.now() - p.finished) / 864e5) : null; };
  A.retakePlacement = function () {
    var p = A.LS.get("placement");
    if (p && p.complete) { var prev = A.LS.get("placement-prev") || []; prev.push({ finished: p.finished, correct: p.correct, total: p.total, by_domain: p.by_domain, subnet: p.subnet }); A.LS.set("placement-prev", prev); }
    A.LS.set("placement", null); A.placementMenu();
  };
})(window.CCNA);
