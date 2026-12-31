// SPDX-License-Identifier: GPL-3.0
/*
    Copyright 2021 0KIMS association.

    This file is generated with [snarkJS](https://github.com/iden3/snarkjs).

    snarkJS is a free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    snarkJS is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
    or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public
    License for more details.

    You should have received a copy of the GNU General Public License
    along with snarkJS. If not, see <https://www.gnu.org/licenses/>.
*/

pragma solidity >=0.7.0 <0.9.0;

contract Groth16Verifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 7002512150987967095118441671490064070097388031145963119150839815207345252358;
    uint256 constant alphay  = 19412797016641686787491707577759794768351534418161466948243224258740827690749;
    uint256 constant betax1  = 12289108530554520586895143063399930110706336796345338011532019227121468370281;
    uint256 constant betax2  = 17557663134531994563408189910145912629791970981576711233139503348362282159812;
    uint256 constant betay1  = 15612780076903458036804869649620752221116684819209950860260466661820025431316;
    uint256 constant betay2  = 3189051883262236965676401898436147061559336234131193459007887169846388450906;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 14187565960108390270595144733066065197252522928501220486566026576378623335854;
    uint256 constant deltax2 = 12526870825542679490388722123590383075767127205253027543682274342096578247411;
    uint256 constant deltay1 = 21297754709296679671576993226925637436857440877476535798456925402302060418198;
    uint256 constant deltay2 = 2275487305448229358793084597159690741208416621847971205079589412887373481976;

    
    uint256 constant IC0x = 7925186994597323039446825260089268831117647552819006993195602120635850735697;
    uint256 constant IC0y = 5681438014078659220725741129937442656294966941152412060959051253868823614981;
    
    uint256 constant IC1x = 4824537928104061262063521396215385022663369390275740579049542618486870866231;
    uint256 constant IC1y = 10721140159820713948650938303149106100204840782714882044227455521180696436955;
    
    uint256 constant IC2x = 12850209964211510360849361272622184403322000836458457723206801825001097034995;
    uint256 constant IC2y = 954409802291435156059378692956631043123101216745359452840977150406210602132;
    
    uint256 constant IC3x = 11127675738626986888789269276996396728603654374839093791569321430691981345024;
    uint256 constant IC3y = 21135885508830308630407085714899036528350289097524350787708599963379222442188;
    
    uint256 constant IC4x = 10707408218247640913826971767389499062332180977514245023159939049974744938970;
    uint256 constant IC4y = 2575117558895830466274855989968118563262676591304989082235530228428728508361;
    
    uint256 constant IC5x = 1663044632260882364667231523363862329568747920043836552000502766581984453442;
    uint256 constant IC5y = 2493152210063297837016809309004117172860631450720439258765202782917042566170;
    
    uint256 constant IC6x = 12561902253246286183834485635623185934818449559229504653369617298639812742571;
    uint256 constant IC6y = 13031266042536537018817290957633416913003899819234673412018106634967905709142;
    
    uint256 constant IC7x = 12101181691129247775783267454371169245521611385422570663556316131988220220179;
    uint256 constant IC7y = 20102832174556803103995372842108703581453498774635592777190848542406412378830;
    
    uint256 constant IC8x = 477878510087894651717923087915370732996165606571256597017158005614184665837;
    uint256 constant IC8y = 18342377668052449180994604509001116648728337655476503056102472375033971842542;
    
    uint256 constant IC9x = 13584782633636783064340987717489442838963363350510210380815607729568217954751;
    uint256 constant IC9y = 1126768111530257342139849887048689268214546646272275335737879185124996058541;
    
    uint256 constant IC10x = 12018727975732272805661118333060518825430303905639172787118959797799326834074;
    uint256 constant IC10y = 3309328391645311847210464946627491056336556674061719386785389400821762326564;
    
    uint256 constant IC11x = 10001320804205911588618180603750176501697422603439294917140940926293243192299;
    uint256 constant IC11y = 21109109633334317457417631973993345077634784568068632034042584699911954031257;
    
    uint256 constant IC12x = 19938220620780034110510037087503509000828761940712502568214434601907119234346;
    uint256 constant IC12y = 2842471816108417803808979066072964402825729751612310769276092449030615627119;
    
    uint256 constant IC13x = 17911373912196329151782470659857526976933228599699589880514942304890692007456;
    uint256 constant IC13y = 11181818272706013629413082001476815764347734015712942085622852021234048453430;
    
    uint256 constant IC14x = 12293533582215802327879530671300892914226993382383384094125676497603173909221;
    uint256 constant IC14y = 5787013404297532566272863572440849232623928593537114592529118861851724983465;
    
    uint256 constant IC15x = 6615051389516627285919786217313062982174123676814473402842791675528385123561;
    uint256 constant IC15y = 16159883676582705457940216435342681509816836762754132039802504451155873519477;
    
    uint256 constant IC16x = 18721576836182748308159260571839518191359582499683490322824367192445927609416;
    uint256 constant IC16y = 3020428907344264596802363713701502714216185789081843186822651588797375234877;
    
    uint256 constant IC17x = 19833496958722153834848048528405288466799205250223291585999933484144049007454;
    uint256 constant IC17y = 12092892327701509612912919671543738895922380241772306911310582503253248032656;
    
    uint256 constant IC18x = 14888621117693092551602361919470870797193874482731038282602869393505538311974;
    uint256 constant IC18y = 3880350840239745335329218213691005780215548875929595022085022727928326929300;
    
    uint256 constant IC19x = 13288620842444171638691367245468547284266529659370588379795599799600008173815;
    uint256 constant IC19y = 9822671729673203792249177730283980647259708211467815585795410416839624072738;
    
    uint256 constant IC20x = 6295661306413167368477601504958386623525649803865737519607244721592622528244;
    uint256 constant IC20y = 21266412914524557686259024711765223027883098810003370466083403069677216367837;
    
    uint256 constant IC21x = 21808039830048263599726526111404888694808306922099831106618563104261960238502;
    uint256 constant IC21y = 18414565084436046951692126744890689710504149550669772557354610565953966446054;
    
    uint256 constant IC22x = 10050806207061727402277327315043347424932735139409075807630483245482513411891;
    uint256 constant IC22y = 21112161435379656828312671620104774964892503039832979788534249858598862285671;
    
    uint256 constant IC23x = 11963291352259129287735382000167353868692039645779342817870160025086328925372;
    uint256 constant IC23y = 16083658463034073496016673753817478539898479290846747402948939726165672390859;
    
    uint256 constant IC24x = 20316033503599920316737269993200376164314567106716642282011353041047630363038;
    uint256 constant IC24y = 3447652456862220020720004144173083747129225926555139838770441966018715903063;
    
    uint256 constant IC25x = 779713413487233161901933085242194464132869764614618344194441889216488747711;
    uint256 constant IC25y = 20024549084194395617940570382522499197203169193797622568625466981033802153685;
    
    uint256 constant IC26x = 140049038075426972490585939409836948397425995774269015615996927907297300231;
    uint256 constant IC26y = 16731990302154568918532878538811474001827625141023295376238205611681951351129;
    
    uint256 constant IC27x = 923075929696264138653587032695514334039918132793266107258848327914944992483;
    uint256 constant IC27y = 18322768345073239437514768726177872617585015956117024822476860125595274714304;
    
    uint256 constant IC28x = 14478381661189547885620403811038732265694890720756242616885791861060556374256;
    uint256 constant IC28y = 9164390380551623223135267360596589213951144267391473003860398331147403740731;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[28] calldata _pubSignals) external view returns (bool) {
        assembly {
            function checkField(v) {
                if iszero(lt(v, r)) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }
            
            // G1 function to multiply a G1 value(x,y) to value in an address
            function g1_mulAccC(pR, x, y, s) {
                let success
                let mIn := mload(0x40)
                mstore(mIn, x)
                mstore(add(mIn, 32), y)
                mstore(add(mIn, 64), s)

                success := staticcall(sub(gas(), 2000), 7, mIn, 96, mIn, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }

                mstore(add(mIn, 64), mload(pR))
                mstore(add(mIn, 96), mload(add(pR, 32)))

                success := staticcall(sub(gas(), 2000), 6, mIn, 128, pR, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }

            function checkPairing(pA, pB, pC, pubSignals, pMem) -> isOk {
                let _pPairing := add(pMem, pPairing)
                let _pVk := add(pMem, pVk)

                mstore(_pVk, IC0x)
                mstore(add(_pVk, 32), IC0y)

                // Compute the linear combination vk_x
                
                g1_mulAccC(_pVk, IC1x, IC1y, calldataload(add(pubSignals, 0)))
                
                g1_mulAccC(_pVk, IC2x, IC2y, calldataload(add(pubSignals, 32)))
                
                g1_mulAccC(_pVk, IC3x, IC3y, calldataload(add(pubSignals, 64)))
                
                g1_mulAccC(_pVk, IC4x, IC4y, calldataload(add(pubSignals, 96)))
                
                g1_mulAccC(_pVk, IC5x, IC5y, calldataload(add(pubSignals, 128)))
                
                g1_mulAccC(_pVk, IC6x, IC6y, calldataload(add(pubSignals, 160)))
                
                g1_mulAccC(_pVk, IC7x, IC7y, calldataload(add(pubSignals, 192)))
                
                g1_mulAccC(_pVk, IC8x, IC8y, calldataload(add(pubSignals, 224)))
                
                g1_mulAccC(_pVk, IC9x, IC9y, calldataload(add(pubSignals, 256)))
                
                g1_mulAccC(_pVk, IC10x, IC10y, calldataload(add(pubSignals, 288)))
                
                g1_mulAccC(_pVk, IC11x, IC11y, calldataload(add(pubSignals, 320)))
                
                g1_mulAccC(_pVk, IC12x, IC12y, calldataload(add(pubSignals, 352)))
                
                g1_mulAccC(_pVk, IC13x, IC13y, calldataload(add(pubSignals, 384)))
                
                g1_mulAccC(_pVk, IC14x, IC14y, calldataload(add(pubSignals, 416)))
                
                g1_mulAccC(_pVk, IC15x, IC15y, calldataload(add(pubSignals, 448)))
                
                g1_mulAccC(_pVk, IC16x, IC16y, calldataload(add(pubSignals, 480)))
                
                g1_mulAccC(_pVk, IC17x, IC17y, calldataload(add(pubSignals, 512)))
                
                g1_mulAccC(_pVk, IC18x, IC18y, calldataload(add(pubSignals, 544)))
                
                g1_mulAccC(_pVk, IC19x, IC19y, calldataload(add(pubSignals, 576)))
                
                g1_mulAccC(_pVk, IC20x, IC20y, calldataload(add(pubSignals, 608)))
                
                g1_mulAccC(_pVk, IC21x, IC21y, calldataload(add(pubSignals, 640)))
                
                g1_mulAccC(_pVk, IC22x, IC22y, calldataload(add(pubSignals, 672)))
                
                g1_mulAccC(_pVk, IC23x, IC23y, calldataload(add(pubSignals, 704)))
                
                g1_mulAccC(_pVk, IC24x, IC24y, calldataload(add(pubSignals, 736)))
                
                g1_mulAccC(_pVk, IC25x, IC25y, calldataload(add(pubSignals, 768)))
                
                g1_mulAccC(_pVk, IC26x, IC26y, calldataload(add(pubSignals, 800)))
                
                g1_mulAccC(_pVk, IC27x, IC27y, calldataload(add(pubSignals, 832)))
                
                g1_mulAccC(_pVk, IC28x, IC28y, calldataload(add(pubSignals, 864)))
                

                // -A
                mstore(_pPairing, calldataload(pA))
                mstore(add(_pPairing, 32), mod(sub(q, calldataload(add(pA, 32))), q))

                // B
                //
                // NOTE ON G2 ORDERING.  `_pB` is expected to ALREADY be in
                // EIP-197 order, i.e. [x_im, x_re, y_im, y_re], and is passed
                // through unchanged here.  The verification-key constants
                // above (betax1/betax2/...) are likewise emitted im-first.
                //
                // The swap therefore happens on the CALLER side, not in this
                // contract.  `snarkjs zkey export soliditycalldata` performs
                // it for you (see src/groth16_exportsoliditycalldata.js).  If
                // you build calldata by hand from a proof.json, you must swap
                // each G2 coordinate pair yourself:
                //
                //     B = [[pi_b[0][1], pi_b[0][0]],
                //          [pi_b[1][1], pi_b[1][0]]]
                //
                // Passing proof.json's natural order straight through yields
                // an off-curve point; the pairing precompile then fails and
                // verifyProof returns false for an otherwise valid proof.
                mstore(add(_pPairing, 64), calldataload(pB))
                mstore(add(_pPairing, 96), calldataload(add(pB, 32)))
                mstore(add(_pPairing, 128), calldataload(add(pB, 64)))
                mstore(add(_pPairing, 160), calldataload(add(pB, 96)))

                // alpha1
                mstore(add(_pPairing, 192), alphax)
                mstore(add(_pPairing, 224), alphay)

                // beta2
                mstore(add(_pPairing, 256), betax1)
                mstore(add(_pPairing, 288), betax2)
                mstore(add(_pPairing, 320), betay1)
                mstore(add(_pPairing, 352), betay2)

                // vk_x
                mstore(add(_pPairing, 384), mload(add(pMem, pVk)))
                mstore(add(_pPairing, 416), mload(add(pMem, add(pVk, 32))))


                // gamma2
                mstore(add(_pPairing, 448), gammax1)
                mstore(add(_pPairing, 480), gammax2)
                mstore(add(_pPairing, 512), gammay1)
                mstore(add(_pPairing, 544), gammay2)

                // C
                mstore(add(_pPairing, 576), calldataload(pC))
                mstore(add(_pPairing, 608), calldataload(add(pC, 32)))

                // delta2
                mstore(add(_pPairing, 640), deltax1)
                mstore(add(_pPairing, 672), deltax2)
                mstore(add(_pPairing, 704), deltay1)
                mstore(add(_pPairing, 736), deltay2)


                let success := staticcall(sub(gas(), 2000), 8, _pPairing, 768, _pPairing, 0x20)

                isOk := and(success, mload(_pPairing))
            }

            let pMem := mload(0x40)
            mstore(0x40, add(pMem, pLastMem))

            // Validate that all evaluations ∈ F
            
            checkField(calldataload(add(_pubSignals, 0)))
            
            checkField(calldataload(add(_pubSignals, 32)))
            
            checkField(calldataload(add(_pubSignals, 64)))
            
            checkField(calldataload(add(_pubSignals, 96)))
            
            checkField(calldataload(add(_pubSignals, 128)))
            
            checkField(calldataload(add(_pubSignals, 160)))
            
            checkField(calldataload(add(_pubSignals, 192)))
            
            checkField(calldataload(add(_pubSignals, 224)))
            
            checkField(calldataload(add(_pubSignals, 256)))
            
            checkField(calldataload(add(_pubSignals, 288)))
            
            checkField(calldataload(add(_pubSignals, 320)))
            
            checkField(calldataload(add(_pubSignals, 352)))
            
            checkField(calldataload(add(_pubSignals, 384)))
            
            checkField(calldataload(add(_pubSignals, 416)))
            
            checkField(calldataload(add(_pubSignals, 448)))
            
            checkField(calldataload(add(_pubSignals, 480)))
            
            checkField(calldataload(add(_pubSignals, 512)))
            
            checkField(calldataload(add(_pubSignals, 544)))
            
            checkField(calldataload(add(_pubSignals, 576)))
            
            checkField(calldataload(add(_pubSignals, 608)))
            
            checkField(calldataload(add(_pubSignals, 640)))
            
            checkField(calldataload(add(_pubSignals, 672)))
            
            checkField(calldataload(add(_pubSignals, 704)))
            
            checkField(calldataload(add(_pubSignals, 736)))
            
            checkField(calldataload(add(_pubSignals, 768)))
            
            checkField(calldataload(add(_pubSignals, 800)))
            
            checkField(calldataload(add(_pubSignals, 832)))
            
            checkField(calldataload(add(_pubSignals, 864)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
