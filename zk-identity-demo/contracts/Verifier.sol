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
    uint256 constant alphax  = 10803785389503965248637330186412526802980524590426664129654354428762657198944;
    uint256 constant alphay  = 14944362190160335938532245052673487858362521484458834021787203081205263587063;
    uint256 constant betax1  = 5450403816661464093249988210505020673269553581641428118388987629916118839937;
    uint256 constant betax2  = 5100760172836137512437031988067442717964848293282864409321825655197686939212;
    uint256 constant betay1  = 3702676769377614680259318659384964265347291385333716407384546220027831013584;
    uint256 constant betay2  = 21818102549980082965055333353608595393881329743863607938017094553222376508639;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 294372458948872057880763408479717684481797813311195934651938485548364695848;
    uint256 constant deltax2 = 19050305624880968266629363060549980463982986115419850620229640958749086357369;
    uint256 constant deltay1 = 2133681915962650872996388538876734826146073606261499703003151524425529234109;
    uint256 constant deltay2 = 15947881549028854488053202895610093744753357555968163259872467249023167650624;

    
    uint256 constant IC0x = 17695748723620724133907234944504313642160569941351509432455447470693672813138;
    uint256 constant IC0y = 4387102574443287493036984008870209463630725953694529841766228454396994163620;
    
    uint256 constant IC1x = 4231595853321770559788836066924952619142107377267495197817838973379377822999;
    uint256 constant IC1y = 17807479591827315653751271670096294464324109971863351340027083411970571461763;
    
    uint256 constant IC2x = 11762372428559885364755945794910499871058882721627250414881127294782752002745;
    uint256 constant IC2y = 5927801121230139796568510944409009972445848526727712598516996232949037520741;
    
    uint256 constant IC3x = 14372683104645772120040466056049565070970115816024214482611608388981321318823;
    uint256 constant IC3y = 12128430291254685687894547826054132342252525435825910842659610053228882435789;
    
    uint256 constant IC4x = 2942011833656509031118610331854680792345165911972958875142558847823824104649;
    uint256 constant IC4y = 18737163896187540811845640045893606684595595499586518780654886524546804082683;
    
    uint256 constant IC5x = 3816221091131562258108002453780385139779428176013634016500019679318299175120;
    uint256 constant IC5y = 1527485776021830318182101768604340159581542617613451071714208455953221130042;
    
    uint256 constant IC6x = 580978728104324663246590229475814746333018117169197376251413660784170384179;
    uint256 constant IC6y = 3916626914900892715457229085630051559330825575397697683402317872689767469577;
    
    uint256 constant IC7x = 9181226314582594697733707869605441963471311428485248548390845985994942193857;
    uint256 constant IC7y = 20278065996151640471273339704388820698433928044960627178028333627254296196166;
    
    uint256 constant IC8x = 586283403397271440178129556010972249239156936149422826354306098205882493774;
    uint256 constant IC8y = 5641259793525593236512797576878299594766002546606345167999909866213503470593;
    
    uint256 constant IC9x = 3205522706797671415063199997931113261951922469504253663684216578837703675654;
    uint256 constant IC9y = 9780745920973226257471615301457122988986612109189009891717164819656151081873;
    
    uint256 constant IC10x = 18593493180432879957424328535165987543293324001501556313009258687322564667393;
    uint256 constant IC10y = 11210190170345546673053677307651888624579697118383186901634439392671218733711;
    
    uint256 constant IC11x = 8560871239087641915001274198060307860922456498416555655305890313330235754360;
    uint256 constant IC11y = 13642432700638971988094104671540450796405015536589586257570497137055631645607;
    
    uint256 constant IC12x = 16422796265588304897708723953406438169467699406249756853788088993673760337247;
    uint256 constant IC12y = 19676833985419328440533691905907327081801470629722463724138349222090324832146;
    
    uint256 constant IC13x = 4129581404167012983954597276189003307061828194558535645518904241369841326228;
    uint256 constant IC13y = 7557672477126584330023994956913615448545807484313812470967792768110392710157;
    
    uint256 constant IC14x = 16154612836356713746573272626266680546889494957917614887926564861004292214860;
    uint256 constant IC14y = 12708784813515656150952174467342572043975642276293932346248962099172377708386;
    
    uint256 constant IC15x = 4670981965235483521601761470536551245347419428672521882094048209727458173350;
    uint256 constant IC15y = 642251606641578018062604007840243608709504740846560853149608284127393403027;
    
    uint256 constant IC16x = 11915915685780209420305921779009351263445476688222596544261238720523315275352;
    uint256 constant IC16y = 16160257778211800765648846979373094694947374883376368145958971741565531808508;
    
    uint256 constant IC17x = 5778609070733649844085189552603723884934662458620018859239583025487952089493;
    uint256 constant IC17y = 19453591956568324310817593487220254458780565099425760081440434693704103835350;
    
    uint256 constant IC18x = 18099637570819204944650761948231036022518490368754059883568205615914753415748;
    uint256 constant IC18y = 8831046363471549719870701170635351145501456182974401438978263667419989444368;
    
    uint256 constant IC19x = 17429352565891826421710774837467892790858066578333333479690530316239679695090;
    uint256 constant IC19y = 21035632444656225340552402869860314414916451582528768112784018733393999204846;
    
    uint256 constant IC20x = 5613055089609372253760119038875159010850192218227645021546562352664976015725;
    uint256 constant IC20y = 7950219520315769237647943792088575017688552394106273932132077380836200085635;
    
    uint256 constant IC21x = 18501600472200571775460608193427781884080058862029659080538545653994201340923;
    uint256 constant IC21y = 13125407819273811882345829584100002810802391427710330944296308679462034701321;
    
    uint256 constant IC22x = 16754527112255624190572612264208509090341111586281543932207043903924965987582;
    uint256 constant IC22y = 2805883348159925773872348768521400578851606367882135162565355771228799568857;
    
    uint256 constant IC23x = 11034818143992561727500919922954326346488978045786381644786928304224791885190;
    uint256 constant IC23y = 3672914289060905940383318453715660904299963359084296525838246608875548618733;
    
    uint256 constant IC24x = 21479764319226265439226326268316169856031194824248824961132909094123028616292;
    uint256 constant IC24y = 18870998675755899201504039578527334742904687295381387384195799754133764883056;
    
    uint256 constant IC25x = 6995482872483059993301894585591398492929171568396518696886348610050259388297;
    uint256 constant IC25y = 10362305701106447949239009667966215456757568441463955954712750329208619748889;
    
    uint256 constant IC26x = 14650638767207291890784181623377209436751074181366191714013364468875856936448;
    uint256 constant IC26y = 1198345777132289681011613041080127525820308180551035597543797935629977566524;
    
    uint256 constant IC27x = 21234100133885209383637224401128783156021649717085353853630718665180863856436;
    uint256 constant IC27y = 10089648712455544773686318441115582725134203007256748791956875080989226725505;
    
    uint256 constant IC28x = 18333526133518542946928789881228603698447831791751305571421624268470373603551;
    uint256 constant IC28y = 17929283364868301624442328242128911605802033405153731744069216708705352482665;
    
 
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
