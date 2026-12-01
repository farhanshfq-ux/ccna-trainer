/* courses3.js: "from zero" courses for routing and IP services: route selection and static routes,
   OSPF, HSRP and VRRP, NAT and PAT, and ACLs. Same style as course.js and courses2.js. */
(function (A) {
  "use strict";
  var h = A.h, C = A._course, p = C.p, ul = C.ul, ol = C.ol, key = C.key, table = C.table, ask = C.ask;
  function cli(text, title) { return A.exhibit(text, title); }
  function sum(items) { return [p("The whole course in a few lines:"), ul(items), key("Then do a quiz on this topic. Getting questions right a few days later is what makes it stick.")]; }

  /* ---------- Route selection and static routes (3.1, 3.2) ---------- */
  var ROUTES = [
    { t: "What a routing table is", make: function (g) { return [
      p("A router holds a list of networks it knows how to reach: the routing table. Each line says: to reach this network, send the packet to this next router (the next hop), out of this interface."),
      cli("R1# show ip route\nGateway of last resort is 203.0.113.1 to network 0.0.0.0\n\nS*    0.0.0.0/0 [1/0] via 203.0.113.1\nO     10.1.0.0/16 [110/20] via 192.168.12.2, Gi0/1\nS     10.1.5.0/24 [1/0] via 192.168.13.3\nC     192.168.12.0/30 is directly connected, Gi0/1\nL     192.168.12.1/32 is directly connected, Gi0/1", "A routing table"),
      table(["Code", "Where the route came from"], [["C", "Connected: a network on one of the router's own interfaces"], ["L", "Local: the router's own address on that interface (/32)"], ["S", "Static: typed in by hand"], ["S*", "Static default route (the * means default)"], ["O", "Learned through OSPF"], ["D", "Learned through EIGRP"]]),
      p("The numbers in brackets are [administrative distance / metric]. [110/20] means OSPF (110) with a cost of 20."),
      ask(g, "In the line 'O 10.1.0.0/16 [110/20] via 192.168.12.2', what is 192.168.12.2?", ["The next-hop router", ["The router's own address", "The router's own address would show as an L route."], ["The network being reached", "The network is 10.1.0.0/16."]], "'via' always gives the next hop."),
      ask(g, "What does the code L mean?", ["The router's own interface address, as a /32", ["A route learned from a neighbour", "Learned routes use codes such as O or D."], ["A long-distance route", "L is local: the router's own address."]], "Every IP address configured on an interface appears as an L /32 route.")]; } },
    { t: "Longest prefix match comes first", make: function (g) { return [
      p("When a packet arrives, the router looks for every line that contains the destination. If more than one matches, it uses the MOST SPECIFIC one: the one with the biggest slash number. This is called the longest prefix match, and it is always the first rule."),
      p("Using the table from the last chapter:"),
      ul(["To 10.1.5.9: both 10.1.0.0/16 and 10.1.5.0/24 contain it. /24 is longer, so the static route via 192.168.13.3 is used.", "To 10.1.9.9: only 10.1.0.0/16 contains it, so the OSPF route is used.", "To 8.8.8.8: nothing matches except 0.0.0.0/0, the default route."]),
      p("If no line matches and there is no default route, the router drops the packet and sends an ICMP 'destination unreachable' message back to the sender."),
      ask(g, "Using that table, which route does R1 use for a packet to 10.1.5.200?", ["S 10.1.5.0/24 via 192.168.13.3", ["O 10.1.0.0/16, because OSPF is a better protocol", "The longest match decides first. Which protocol it came from only matters when the prefixes are the same."], ["The default route", "The default is only used when nothing more specific matches."]], "/24 is more specific than /16."),
      ask(g, "A router has no default route. A packet arrives for a network not in its table. What happens?", ["It drops the packet and sends an ICMP unreachable message back", ["It floods it out of every interface", "Switches flood unknown frames. Routers drop packets they have no route for."], ["It sends it to the router with the lowest address", "There is no such rule."]], "No match and no default means drop.")]; } },
    { t: "Administrative distance: which source to trust", make: function (g) { return [
      p("Sometimes a router learns the SAME network, with the same slash number, from two different sources: say a static route and OSPF. It can only put one in the table. It picks the source with the lowest administrative distance (AD). AD is how much the router trusts that source: lower is more trusted."),
      table(["Route source", "Default AD"], [["Connected", "0"], ["Static", "1"], ["eBGP", "20"], ["EIGRP (internal)", "90"], ["OSPF", "110"], ["IS-IS", "115"], ["RIP", "120"], ["EIGRP (external)", "170"], ["iBGP", "200"], ["Unusable", "255"]]),
      p("If two routes come from the same source, the metric decides instead (for OSPF, the lowest cost)."),
      key("The order of decisions: 1. longest prefix match. 2. lowest administrative distance. 3. lowest metric. AD has nothing to do with speed or with DHCP. It only decides between sources."),
      ask(g, "Which list goes from MOST trusted to LEAST trusted?", ["Connected, static, EIGRP, OSPF, RIP", ["Static, connected, OSPF, EIGRP, RIP", "Connected (0) beats static (1), and EIGRP (90) beats OSPF (110)."], ["RIP, OSPF, EIGRP, static, connected", "That is backwards. Lower AD is more trusted."]], "0, 1, 90, 110, 120."),
      ask(g, "R1 learns 172.16.0.0/16 from both OSPF and RIP. Which goes in the table?", ["The OSPF route (AD 110 beats 120)", ["The RIP route, because it has fewer hops", "Hop count is RIP's metric. Metrics are only compared within the same protocol."], ["Both, sharing the traffic", "Routes from different sources are not shared. Only the lowest AD goes in."]], "Same prefix, different sources: lowest AD wins.")]; } },
    { t: "Writing a static route", make: function (g) { return [
      cli("ip route 10.2.0.0 255.255.0.0 192.0.2.2\nip route 10.3.0.0 255.255.0.0 GigabitEthernet0/1\nip route 0.0.0.0 0.0.0.0 203.0.113.1\nip route 10.9.9.9 255.255.255.255 192.0.2.2", "Static routes"),
      ul(["Line 1: to reach 10.2.0.0/16, send to the next hop 192.0.2.2.", "Line 2: send it out of an interface instead of to an address.", "Line 3: the default route. 0.0.0.0 with mask 0.0.0.0 matches every address, so it catches whatever nothing else matches.", "Line 4: a host route, /32, for exactly one address."]),
      p("The next hop must be reachable: it has to be on a network the router knows. If the next hop's interface goes down, the static route disappears from the table."),
      cli("ipv6 unicast-routing\nipv6 route 2001:db8:2::/64 2001:db8:12::2\nipv6 route ::/0 2001:db8:12::2", "IPv6 versions"),
      ask(g, "Which command creates a default route via 203.0.113.1?", ["ip route 0.0.0.0 0.0.0.0 203.0.113.1", ["ip route 255.255.255.255 0.0.0.0 203.0.113.1", "The default is network 0.0.0.0 with mask 0.0.0.0."], ["ip default-route 203.0.113.1", "That is not an IOS command."], ["ip route 203.0.113.1 0.0.0.0", "The destination comes first, then the next hop."]], "0.0.0.0/0 matches everything."),
      ask(g, "What does the mask 255.255.255.255 in a static route mean?", ["A host route to exactly one address", ["A default route", "The default uses mask 0.0.0.0."], ["A route to every network", "255.255.255.255 is the most specific mask there is: one address."]], "/32 is a single host.")]; } },
    { t: "Floating static routes: a backup", make: function (g) { return [
      p("You can give a static route your own AD by putting a number on the end. Make it HIGHER than the main route's AD and the static route stays out of the table while the main route exists. If the main route disappears, the static route 'floats' up into the table and takes over."),
      cli("! OSPF normally provides 10.2.0.0/16 (AD 110)\nip route 10.2.0.0 255.255.0.0 192.0.2.2 115", "Backup that is only used if OSPF loses the route"),
      ul(["115 is higher than OSPF's 110, so OSPF wins while it is working.", "Any number above 110 works for an OSPF backup. For an EIGRP backup it must be above 90.", "Without the number, the static route has AD 1 and would REPLACE the OSPF route straight away."]),
      ask(g, "R1 learns 10.2.0.0/16 through OSPF. You want a static route via 192.0.2.2 used ONLY if the OSPF route is lost. Which command?", ["ip route 10.2.0.0 255.255.0.0 192.0.2.2 115", ["ip route 10.2.0.0 255.255.0.0 192.0.2.2", "AD 1 beats 110, so this static route would take over at once."], ["ip route 10.2.0.0 255.255.0.0 192.0.2.2 100", "100 is lower than 110, so it would still beat OSPF."], ["ip route 10.2.0.0 255.255.0.0 192.0.2.2 110 backup", "There is no backup keyword. The AD number alone does it."]], "The backup's AD must be higher than the main route's."),
      ask(g, "A floating static route has AD 130 and OSPF is running fine. Does the static route appear in show ip route?", ["No. It waits until the OSPF route is gone", ["Yes, both appear and share traffic", "Only the lowest-AD route for the same prefix goes in the table."], ["Yes, marked as S*", "S* is a default route. A floating route is simply not shown until it is needed."]], "The higher AD keeps it out of the table until it is needed.")]; } },
    { t: "Routing in a few lines", make: function () { return sum(["The order of decisions: longest prefix match, then lowest AD, then lowest metric.", "AD: connected 0, static 1, eBGP 20, EIGRP 90, OSPF 110, RIP 120, iBGP 200.", "[110/20] means AD 110, metric 20.", "Default route: ip route 0.0.0.0 0.0.0.0 next-hop. Host route: mask 255.255.255.255.", "Floating static: put an AD on the end that is higher than the main route's.", "No match and no default: drop and send ICMP unreachable."]); } }
  ];

  /* ---------- OSPF (3.3) ---------- */
  var OSPF = [
    { t: "What OSPF does", make: function (g) { return [
      p("Typing static routes on every router does not scale, and they do not react when a link fails. OSPF (Open Shortest Path First) lets routers share their networks with each other automatically."),
      ul(["Each router tells its neighbours about its own links. Every router then has the same map of the network.", "Each router works out the shortest path to every network from that map. 'Shortest' means lowest total cost.", "When a link fails, the news spreads and every router works the paths out again."]),
      p("OSPF is an open standard, so it runs on any make of router. Its AD is 110. Routers in one area share one map. The exam only uses a single area: area 0, the backbone."),
      ask(g, "What does OSPF use to pick the best path?", ["The lowest total cost", ["The fewest hops", "Hop count is what RIP uses."], ["The lowest administrative distance", "AD chooses between sources. Within OSPF, cost decides."]], "OSPF adds up the cost of each link along the path."),
      ask(g, "What is the default administrative distance of OSPF?", ["110", ["90", "90 is EIGRP."], ["120", "120 is RIP."], ["1", "1 is a static route."]], "OSPF is 110.")]; } },
    { t: "Cost", make: function (g) { return [
      p("Each interface has a cost. By default: cost = reference bandwidth divided by interface bandwidth. The reference bandwidth is 100 Mbps by default."),
      table(["Interface", "Default cost"], [["10 Mbps", "10"], ["100 Mbps", "1"], ["1 Gbps", "1"], ["10 Gbps", "1"]]),
      p("The cost can never go below 1. So with the default, 100 Mbps, 1 Gbps and 10 Gbps all cost 1, and OSPF cannot tell them apart. The fix is to raise the reference bandwidth on EVERY router:"),
      cli("router ospf 1\n auto-cost reference-bandwidth 10000   (in Mbps: now 10 Gbps = 1, 1 Gbps = 10, 100 Mbps = 100)\n!\ninterface GigabitEthernet0/1\n ip ospf cost 5                          (or set one interface by hand)", "Changing cost"),
      p("A path's cost is the total of the outgoing interfaces along the way."),
      ask(g, "With the default reference bandwidth, what is the OSPF cost of a 1 Gbps interface?", ["1", ["10", "That would need a reference bandwidth of 10,000 Mbps."], ["0.1", "Cost cannot go below 1."]], "100 divided by 1000 is 0.1, which is rounded up to the minimum of 1."),
      ask(g, "Path A has three links costing 1 each. Path B has one link costing 10. Which does OSPF use?", ["Path A, total cost 3", ["Path B, because it is one hop", "OSPF counts cost, not hops."]], "3 is lower than 10.")]; } },
    { t: "Becoming neighbours", make: function (g) { return [
      p("Before routers share anything, they must become neighbours. They find each other by sending Hello messages out of their OSPF interfaces every 10 seconds, to the multicast address 224.0.0.5. If nothing is heard for 40 seconds (the dead interval), the neighbour is dropped."),
      p("These must MATCH on both sides, or they will never become neighbours:"),
      ul(["Area number.", "Hello and dead timers (10 and 40 by default on Ethernet).", "Subnet and mask on the link.", "Authentication, if it is used.", "Stub area setting."]),
      p("The router IDs must be DIFFERENT. If the MTU does not match, they get stuck part-way, in ExStart or Exchange."),
      table(["State", "What it means"], [["Down", "Nothing heard"], ["Init", "Hello received, but it does not list me yet"], ["2-Way", "We both see each other"], ["ExStart / Exchange", "Agreeing who goes first, then swapping summaries"], ["Loading", "Asking for the missing details"], ["Full", "Maps are the same. Done"]]),
      ask(g, "Which two must match on both routers before an OSPF adjacency can form?", ["The area number and the hello/dead timers", ["The router ID and the process ID", "Router IDs must be DIFFERENT. Process IDs are local and do not need to match."], ["The interface bandwidth and the hostname", "Neither is checked."]], "Area and timers are both carried in the Hello and compared."),
      ask(g, "Two routers are stuck in ExStart. What is the usual cause?", ["An MTU mismatch", ["Different process IDs", "The process ID is local to each router."], ["The same area number", "The area must be the same."]], "ExStart and Exchange are where the MTU gets compared.")]; } },
    { t: "Router ID and DR/BDR", make: function (g) { return [
      p("Every OSPF router needs a router ID, written like an IPv4 address. It is chosen in this order:"),
      ol(["The router-id command, if configured.", "Otherwise the highest IP address on a loopback interface.", "Otherwise the highest IP address on an active physical interface."]),
      p("The router ID only changes after a reload or clear ip ospf process."),
      h("h2", { text: "DR and BDR" }),
      p("On a shared Ethernet segment with several routers, they elect a Designated Router (DR) and a Backup (BDR) so that each router only swaps maps with those two, not with everyone. Highest OSPF priority wins (default 1, and 0 means never). If the priorities tie, the highest router ID wins. A new router with a higher priority does NOT take over a DR that is already running."),
      p("The others are called DROTHERs. Two DROTHERs stay at 2-Way with each other, and that is normal. Point-to-point links do not elect a DR."),
      ask(g, "R1 has no router-id command. Loopback0 is 10.255.0.1, Loopback1 is 172.16.1.1, Gi0/0 is 192.168.1.1. What is R1's router ID?", ["172.16.1.1", ["192.168.1.1", "That is the highest address, but loopbacks are checked before physical interfaces."], ["10.255.0.1", "Compare the whole address: 172 is higher than 10."]], "No router-id command, so the highest loopback address."),
      ask(g, "On a shared segment, R3 has OSPF priority 0. What role can it have?", ["Never DR or BDR (a DROTHER)", ["Always the DR", "Priority 0 takes a router out of the election entirely."], ["BDR only", "Priority 0 means it can be neither."]], "0 = never DR or BDR.")]; } },
    { t: "Configuring and checking it", make: function (g) { return [
      cli("router ospf 1\n router-id 1.1.1.1\n network 10.0.12.0 0.0.0.3 area 0\n network 192.168.1.0 0.0.0.255 area 0\n passive-interface GigabitEthernet0/2\n default-information originate", "Classic way: network statements"),
      ul(["The 1 in router ospf 1 is a process ID. It is local only: it does not have to match the neighbour.", "network ... area 0 turns OSPF on for any interface whose address falls inside that range. The middle part is a wildcard mask: 255 minus each part of the subnet mask (/30 = 0.0.0.3, /24 = 0.0.0.255).", "passive-interface: still advertise that network, but send no Hellos out of it. Use it on LAN ports where there are no routers.", "default-information originate: share this router's default route with the others."]),
      cli("interface GigabitEthernet0/1\n ip ospf 1 area 0", "Other way: on the interface"),
      cli("ipv6 router ospf 1\n router-id 1.1.1.1\ninterface GigabitEthernet0/1\n ipv6 ospf 1 area 0", "OSPFv3 for IPv6"),
      cli("show ip ospf neighbor\nshow ip ospf interface brief\nshow ip route ospf\nshow ip protocols", "Checking it"),
      ask(g, "What wildcard mask goes with a /30 network in an OSPF network statement?", ["0.0.0.3", ["255.255.255.252", "That is the subnet mask. The network command takes a wildcard."], ["0.0.0.4", "255 minus 252 is 3."]], "255.255.255.252 becomes 0.0.0.3."),
      ask(g, "What does passive-interface do?", ["Stops OSPF Hellos on that interface but still advertises its network", ["Removes the network from OSPF", "The network is still advertised. Only Hellos stop."], ["Makes the interface the DR", "It sends no Hellos, so it forms no neighbours there at all."]], "Use it towards end users, where no routers should be."),
      ask(g, "Which command shows the neighbours and their state (FULL, 2WAY...)?", ["show ip ospf neighbor", ["show ip route ospf", "That shows the routes learned, not the neighbours."], ["show ip protocols", "That summarises the OSPF settings, not the neighbour states."]], "show ip ospf neighbor.")]; } },
    { t: "OSPF in a few lines", make: function () { return sum(["Link-state, open standard, AD 110. Best path = lowest total cost.", "Cost = 100 Mbps reference / bandwidth, minimum 1. Raise auto-cost reference-bandwidth on every router.", "Hellos every 10 s to 224.0.0.5, dead after 40 s. DR/BDR use 224.0.0.6.", "Must match: area, hello/dead timers, subnet, authentication. Router IDs must differ. MTU mismatch: stuck in ExStart/Exchange.", "Router ID: router-id command, then highest loopback, then highest active interface.", "DR: highest priority (default 1, 0 = never), then highest router ID. No pre-emption.", "Process ID is local. Wildcard = 255 minus the mask."]); } }
  ];

  /* ---------- HSRP and VRRP (3.4) ---------- */
  var FHRP = [
    { t: "Why a gateway needs a backup", make: function (g) { return [
      p("A PC has exactly one default gateway setting, for example 192.168.1.1. If the router with that address fails, the PC cannot leave its own subnet, even if a second router is sitting right there."),
      p("A First Hop Redundancy Protocol (FHRP) fixes this. Two routers share a VIRTUAL IP address and a virtual MAC address. The PCs use the virtual IP as their gateway. One router answers for it. If that router fails, the other takes over the same virtual IP and MAC, and the PCs notice nothing."),
      table(["Protocol", "Made by", "Who forwards"], [["HSRP", "Cisco", "Active router (the other is Standby)"], ["VRRP", "Open standard", "Master router (the others are Backup)"], ["GLBP", "Cisco", "Several routers share the load"]]),
      ask(g, "What do the PCs use as their default gateway when HSRP is running?", ["The virtual IP address", ["The active router's real interface address", "If that router failed, the PCs would lose their gateway. That is the problem HSRP solves."], ["Both routers' addresses", "A PC only has one default gateway setting."]], "The virtual IP moves between routers. The PCs never change their setting.")]; } },
    { t: "HSRP", make: function (g) { return [
      cli("interface GigabitEthernet0/1\n ip address 192.168.1.2 255.255.255.0\n standby version 2\n standby 1 ip 192.168.1.1\n standby 1 priority 110\n standby 1 preempt", "R1 (R2 is the same with 192.168.1.3 and default priority)"),
      ul(["Highest priority becomes Active. The default is 100. If the priorities tie, the highest interface IP wins.", "Pre-emption is OFF by default. Without standby preempt, a router that comes back with a higher priority does NOT take over again.", "Hellos every 3 seconds. Hold time 10 seconds.", "Virtual MAC: version 1 is 0000.0c07.acXX, version 2 is 0000.0c9f.fXXX, where XX or XXX is the group number in hex."]),
      cli("R1# show standby brief\nInterface  Grp  Pri P State   Active   Standby      Virtual IP\nGi0/1      1    110 P Active  local    192.168.1.3  192.168.1.1", "Checking it"),
      ask(g, "R1 (priority 110, preempt) is Active. It reboots, R2 (priority 100) takes over, then R1 comes back. What happens?", ["R1 becomes Active again, because it has preempt and a higher priority", ["R2 stays Active", "That is what happens WITHOUT preempt. R1 has preempt configured."], ["They both become Active", "Only one router is Active per group."]], "Pre-emption lets a higher-priority router take back the Active role."),
      ask(g, "What is the HSRP version 1 virtual MAC for group 10?", ["0000.0c07.ac0a", ["0000.0c07.ac10", "The group number is written in hex: 10 is 0a."], ["0000.5e00.010a", "0000.5e00.01 is VRRP's prefix."]], "0000.0c07.ac + group number in hex."),
      ask(g, "Two HSRP routers both have the default priority and no preempt. Which is Active?", ["The one with the higher interface IP address (if both start together)", ["The one with the lower IP address", "Higher wins on a tie."], ["Neither, until you set a priority", "HSRP always elects one."]], "Default priority is 100 on both, so the higher IP breaks the tie.")]; } },
    { t: "VRRP, and telling them apart", make: function (g) { return [
      cli("interface GigabitEthernet0/1\n vrrp 1 ip 192.168.1.1\n vrrp 1 priority 110", "VRRP on R1"),
      table(["", "HSRP", "VRRP"], [["Made by", "Cisco", "Open standard"], ["Forwarding router", "Active", "Master"], ["The others", "Standby", "Backup"], ["Default priority", "100", "100"], ["Pre-emption", "off by default", "ON by default"], ["Multicast", "224.0.0.2 (v1), 224.0.0.102 (v2)", "224.0.0.18"], ["Virtual MAC", "0000.0c07.acXX (v1)", "0000.5e00.01XX"]]),
      p("VRRP can also use a router's real interface address as the virtual IP. That router is then always the Master while it is up."),
      ask(g, "Which FHRP has pre-emption turned on by default?", ["VRRP", ["HSRP", "HSRP needs standby preempt."], ["Both", "Only VRRP."]], "VRRP pre-empts by default. HSRP does not."),
      ask(g, "show output says a router is 'Master' for group 1. Which protocol is running?", ["VRRP", ["HSRP", "HSRP's states are Active and Standby."], ["GLBP", "GLBP uses AVG and AVF."]], "Master/Backup = VRRP. Active/Standby = HSRP.")]; } },
    { t: "HSRP and VRRP in a few lines", make: function () { return sum(["PCs use a virtual gateway IP. If one router fails, the other takes over the same virtual IP and MAC.", "HSRP (Cisco): Active/Standby, priority 100, highest wins, preempt OFF by default, MAC 0000.0c07.acXX.", "VRRP (open): Master/Backup, priority 100, preempt ON by default, MAC 0000.5e00.01XX, 224.0.0.18.", "standby 1 ip / priority / preempt. Check with show standby brief."]); } }
  ];

  /* ---------- NAT and PAT (4.3) ---------- */
  var NAT = [
    { t: "Why NAT exists", make: function (g) { return [
      p("Private addresses (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) are used inside millions of networks at once, so they are not unique. Internet routers will not carry them."),
      p("NAT (Network Address Translation) runs on the router at the edge. As traffic leaves, it swaps the private source address for a public one. When the reply comes back, it swaps it back."),
      table(["Type", "What it does", "Used for"], [["Static NAT", "One private address is always the same public address", "A server that must be reachable from outside"], ["Dynamic NAT", "Private addresses borrow from a pool of public ones, first come first served", "Rare now"], ["PAT (overload)", "Many private addresses share ONE public address. Port numbers tell them apart", "Almost every office and home"]]),
      ask(g, "50 PCs share a single public IP address. Which type is that?", ["PAT (overload)", ["Static NAT", "Static is one private to one public."], ["Dynamic NAT", "Dynamic needs one public address per PC at a time, from a pool."]], "Many to one is PAT."),
      ask(g, "A web server at 192.168.1.10 must always be reachable from the internet on 203.0.113.10. Which type?", ["Static NAT", ["PAT", "PAT changes the outside port and is meant for traffic going out."], ["Dynamic NAT", "Dynamic would give it a different address at different times."]], "A fixed one-to-one mapping is static NAT.")]; } },
    { t: "The four address names", make: function (g) { return [
      p("The exam uses four names. 'Inside' and 'outside' say WHOSE address it is. 'Local' and 'global' say WHERE it is seen."),
      table(["Name", "What it is", "Example"], [["Inside local", "Your PC's real private address", "192.168.1.10"], ["Inside global", "The public address your PC appears as on the internet", "203.0.113.1"], ["Outside global", "The real address of the server out on the internet", "8.8.8.8"], ["Outside local", "That server's address as seen from inside. Usually the same as outside global", "8.8.8.8"]]),
      cli("R1# show ip nat translations\nPro Inside global      Inside local        Outside local   Outside global\ntcp 203.0.113.1:1025   192.168.1.10:51000  8.8.8.8:443     8.8.8.8:443\ntcp 203.0.113.1:1026   192.168.1.11:51000  8.8.8.8:443     8.8.8.8:443", "PAT in action"),
      p("Look at the two lines. Both PCs used port 51000, so the router gave each one a different outside port (1025 and 1026). That port is how it sends each reply to the right PC."),
      ask(g, "In that output, what is 192.168.1.10?", ["The inside local address", ["The inside global address", "Inside global is the public address: 203.0.113.1."], ["The outside local address", "Outside addresses belong to the server on the internet."]], "Inside = your device. Local = as seen on your own network."),
      ask(g, "A reply arrives at 203.0.113.1 port 1026. Where does the router send it?", ["192.168.1.11 port 51000", ["192.168.1.10 port 51000", "Port 1025 belongs to .10. Port 1026 belongs to .11."], ["To both PCs", "The port picks exactly one line in the table."]], "The router looks up the outside port in its table.")]; } },
    { t: "Configuring it", make: function (g) { return [
      p("First, tell the router which side is which. Every NAT setup needs this:"),
      cli("interface GigabitEthernet0/1\n ip nat inside\ninterface GigabitEthernet0/0\n ip nat outside", "Inside and outside"),
      cli("ip nat inside source static 192.168.1.10 203.0.113.10", "Static NAT"),
      cli("access-list 1 permit 192.168.1.0 0.0.0.255\nip nat inside source list 1 interface GigabitEthernet0/0 overload", "PAT using the outside interface's address"),
      cli("access-list 1 permit 192.168.1.0 0.0.0.255\nip nat pool PUBLIC 203.0.113.20 203.0.113.30 netmask 255.255.255.0\nip nat inside source list 1 pool PUBLIC", "Dynamic NAT from a pool (add overload for PAT on the pool)"),
      ul(["The access list chooses WHICH inside addresses get translated.", "The word overload is what makes it PAT.", "Common faults: inside and outside swapped on the interfaces, the access list not matching the PCs, or a dynamic pool running out of addresses."]),
      cli("show ip nat translations\nshow ip nat statistics\nclear ip nat translation *", "Checking it"),
      ask(g, "Which keyword turns dynamic NAT into PAT?", ["overload", ["pat", "There is no pat keyword."], ["static", "static is one-to-one NAT."]], "overload = many inside addresses share one public address."),
      ask(g, "PAT is configured but nothing is translated. show run shows 'ip nat outside' on the LAN interface and 'ip nat inside' on the internet interface. What is wrong?", ["Inside and outside are swapped", ["The access list needs to be 100 or higher", "A standard list (1 to 99) is normal for NAT."], ["PAT needs a pool", "PAT can use the interface address instead of a pool."]], "The LAN side is inside, the internet side is outside.")]; } },
    { t: "NAT in a few lines", make: function () { return sum(["Static: one to one, for servers. Dynamic: from a pool. PAT (overload): many share one, using port numbers.", "Inside local = your private address. Inside global = your public address. Outside = the far server.", "ip nat inside / ip nat outside on the interfaces, every time.", "PAT: ip nat inside source list 1 interface Gi0/0 overload.", "Check with show ip nat translations and show ip nat statistics."]); } }
  ];

  /* ---------- ACLs (4.6) ---------- */
  var ACL = [
    { t: "What an ACL does", make: function (g) { return [
      p("An access control list (ACL) is a list of permit and deny lines. Applied to an interface, it decides which packets may pass."),
      ol(["The router checks the lines from the top, one by one.", "The FIRST line that matches decides. The rest are ignored.", "At the very end there is an invisible line: deny everything (the implicit deny). If no line matches, the packet is dropped."]),
      key("So a list with only deny lines blocks EVERYTHING, because the invisible deny catches whatever is left. Most lists need a permit somewhere."),
      cli("access-list 10 deny host 192.168.1.50\naccess-list 10 permit 192.168.1.0 0.0.0.255", "Example"),
      ask(g, "With the list above, what happens to a packet from 192.168.1.50?", ["Denied by line 1", ["Permitted by line 2", "Line 1 matches first, so line 2 is never checked."], ["Permitted, because permit lines win", "There is no such rule. First match wins."]], "Top down, first match wins."),
      ask(g, "With the same list, what happens to a packet from 10.1.1.1?", ["Denied by the invisible deny at the end", ["Permitted, because nothing denies it", "Nothing permits it either, so the implicit deny drops it."]], "No match means the implicit deny.")]; } },
    { t: "Wildcard masks, host and any", make: function (g) { return [
      p("ACLs use wildcard masks, not subnet masks. In a wildcard, 0 means 'this part must match' and 255 means 'anything is fine here'. To get one, take 255 minus each part of the subnet mask."),
      table(["Network", "Subnet mask", "Wildcard"], [["/24", "255.255.255.0", "0.0.0.255"], ["/26", "255.255.255.192", "0.0.0.63"], ["/30", "255.255.255.252", "0.0.0.3"], ["/16", "255.255.0.0", "0.0.255.255"], ["one host", "255.255.255.255", "0.0.0.0"]]),
      ul(["host 10.1.1.10 is short for 10.1.1.10 0.0.0.0: exactly that one address.", "any is short for 0.0.0.0 255.255.255.255: every address."]),
      ask(g, "What wildcard mask matches the network 172.16.4.0/26?", ["0.0.0.63", ["255.255.255.192", "That is the subnet mask. ACLs use the wildcard."], ["0.0.0.64", "255 minus 192 is 63."]], "255 - 192 = 63."),
      ask(g, "What does 'host 10.1.1.10' mean in an ACL?", ["Only the address 10.1.1.10", ["Every address in 10.1.1.0/24", "That would be 10.1.1.0 0.0.0.255."], ["Any address", "That is the any keyword."]], "host = wildcard 0.0.0.0.")]; } },
    { t: "Standard and extended", make: function (g) { return [
      table(["", "Standard", "Extended"], [["Numbers", "1 to 99, 1300 to 1999", "100 to 199, 2000 to 2699"], ["Can match", "Source address only", "Protocol, source, destination and port"], ["Place it", "Near the DESTINATION", "Near the SOURCE"]]),
      p("Why the placement? A standard list only knows the source, so put it near the source and it would block that host from going ANYWHERE. Put it near the destination. An extended list is precise, so put it near the source and the unwanted traffic is dropped before it crosses the network."),
      cli("access-list 110 permit tcp 192.168.1.0 0.0.0.255 host 10.1.1.10 eq 22\n!        protocol  source              destination      port", "Extended: allow 192.168.1.0/24 to SSH to one server"),
      p("The port goes after the DESTINATION when it is the service being reached. SSH is 22, Telnet 23, HTTP 80, HTTPS 443, DNS 53 (UDP and TCP)."),
      ask(g, "Which entry permits ONLY hosts in 192.168.1.0/24 to open SSH sessions to the server 10.1.1.10?", ["access-list 110 permit tcp 192.168.1.0 0.0.0.255 host 10.1.1.10 eq 22", ["access-list 110 permit tcp 192.168.1.0 0.0.0.255 eq 22 host 10.1.1.10", "eq 22 is on the source side here, so it would match traffic FROM port 22."], ["access-list 110 permit tcp 192.168.1.0 255.255.255.0 host 10.1.1.10 eq 22", "255.255.255.0 is a subnet mask. ACLs need the wildcard 0.0.0.255."], ["access-list 10 permit 192.168.1.0 0.0.0.255", "A standard list cannot match the destination or the port."]], "Protocol, source, destination, then the destination port."),
      ask(g, "Where should a STANDARD ACL go?", ["As close to the destination as possible", ["As close to the source as possible", "It only checks the source, so there it would block that source from everything."], ["On the internet interface only", "Placement depends on the destination, not on the internet."]], "Standard near the destination, extended near the source.")]; } },
    { t: "Applying and editing", make: function (g) { return [
      cli("interface GigabitEthernet0/1\n ip access-group 110 in\n!\nline vty 0 4\n access-class 10 in", "Applying an ACL"),
      ul(["ip access-group goes on an interface, with in (as packets arrive) or out (as they leave).", "One ACL per interface, per direction, per protocol (one IPv4 in, one IPv4 out).", "access-class on the vty lines controls who can SSH or Telnet TO the router itself.", "An outbound ACL does not filter traffic the router creates itself, such as its own pings."]),
      cli("ip access-list extended WEB-ONLY\n 10 permit tcp any host 10.1.1.10 eq 443\n 20 deny ip any any log\n!\nip access-list extended WEB-ONLY\n 15 permit tcp any host 10.1.1.10 eq 80   (inserted between 10 and 20)\n no 20                                    (deletes one line)", "Named ACLs can be edited line by line"),
      cli("show access-lists              (each line with its match counter)\nshow ip interface Gi0/1        (which ACL is applied, and which way)", "Checking it"),
      ask(g, "You want only the admin PC 192.168.1.5 to be able to SSH to the router. Where do you apply access-list 10 permit host 192.168.1.5?", ["line vty 0 4, access-class 10 in", ["interface Gi0/1, ip access-group 10 in", "That would filter ALL traffic arriving on the interface, not just logins to the router."], ["line console 0, access-class 10 in", "The console is the physical cable port, not SSH."]], "access-class on the vty lines controls remote logins."),
      ask(g, "How many IPv4 ACLs can be applied inbound on one interface at the same time?", ["One", ["Two", "One per direction: one in and one out."], ["As many as you like", "A new ip access-group replaces the old one."]], "One per interface, per direction, per protocol.")]; } },
    { t: "ACLs in a few lines", make: function () { return sum(["Top down, first match wins, invisible deny any at the end.", "Wildcard = 255 minus the mask. host = 0.0.0.0, any = everything.", "Standard (1 to 99): source only, place near the destination. Extended (100 to 199): place near the source.", "Extended order: protocol, source, destination, eq port.", "ip access-group N in/out on interfaces. access-class on vty lines.", "Named ACLs let you insert and delete lines by sequence number."]); } }
  ];

  A.COURSES.push(
    { id: "routes", obj: ["3.1", "3.2"], title: "Routing tables and static routes from zero", sub: "Longest match, administrative distance, static, default and floating routes", chapters: ROUTES },
    { id: "ospf", obj: ["3.3"], title: "OSPF from zero", sub: "Cost, neighbours, router ID, DR/BDR and the commands", chapters: OSPF },
    { id: "fhrp", obj: ["3.4"], title: "HSRP and VRRP from zero", sub: "A backup default gateway, and telling the protocols apart", chapters: FHRP },
    { id: "nat", obj: ["4.3"], title: "NAT and PAT from zero", sub: "Why NAT exists, the four address names and the configuration", chapters: NAT },
    { id: "acl", obj: ["4.6"], title: "ACLs from zero", sub: "First match, wildcards, standard and extended, applying them", chapters: ACL });
})(window.CCNA);
