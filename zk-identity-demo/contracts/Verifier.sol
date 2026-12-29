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
    uint256 constant alphax  = 17711545888361998324668997421733848164912874610290483375086405950782125967898;
    uint256 constant alphay  = 19947594427458343377559677028559488151211863026916012532531522329453399610056;
    uint256 constant betax1  = 1476517932912267149293703318766832667910587020884137190148085406842365428034;
    uint256 constant betax2  = 12324509749614102765052752926261595523394857556654448370323553435460043612181;
    uint256 constant betay1  = 20082098587569647212453152125856665527547164914818758764156826822922966430581;
    uint256 constant betay2  = 1086960485362287270821185148884869351727917371606524644669580162580365311315;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 1516402887697930339999362300929317473795586384371489210275235886066617681066;
    uint256 constant deltax2 = 12888468359422921939352639233482225558152518859263042967555561157917210793645;
    uint256 constant deltay1 = 14770517668590049649004214533661175454871948620924043070659213531853154989875;
    uint256 constant deltay2 = 10607061471489926144398925112273044959170030144332999130700446579609200994659;

    
    uint256 constant IC0x = 19972819916461745285674067722067650096280637063891147834772109180904181853161;
    uint256 constant IC0y = 299082651636070469888145894317401407073810207442932950859204647966914532416;
    
    uint256 constant IC1x = 15065577328224524094384969178586084770386285417273765569408210389743410764437;
    uint256 constant IC1y = 20500703461133082292922631897308700230235785056543618778375109460403618831449;
    
    uint256 constant IC2x = 11418082540961568652402527830698281177329299835492013286787161231465687509309;
    uint256 constant IC2y = 18383551530610504044112091462079713759664402934628379585348235256611811242065;
    
    uint256 constant IC3x = 3337546923449615121528982629266435855020708507468062242778871433061738150533;
    uint256 constant IC3y = 16260536031522264139263879159063576808435750891379496638293916669665882061512;
    
    uint256 constant IC4x = 12035846491144248678444510089128247743614757089058403022273367875772529887511;
    uint256 constant IC4y = 1620235722529043862251880136315814330073129784997637347066159510307557466349;
    
    uint256 constant IC5x = 8005709633150340523764757589384476172634649935208272887375986691256583252525;
    uint256 constant IC5y = 8563540411550299493176737488416186994739710325998120548817835322809436443074;
    
    uint256 constant IC6x = 20948134177854485251033325631041853847314374753293045537141027612026054990315;
    uint256 constant IC6y = 12159202781132726791989151882296718834388750864727301233035636783031972222163;
    
    uint256 constant IC7x = 5003506205357163968804502636542955399513077639468215449556732778668576924772;
    uint256 constant IC7y = 3276472641005545038521885859690101070065894009066030115888291333067981903707;
    
    uint256 constant IC8x = 13752061749378561873165539901555151030606327124442224372629639103313903704771;
    uint256 constant IC8y = 11399298912309449460723597919791970835974754686146602166600593354418549054972;
    
    uint256 constant IC9x = 20313003545051167125776689372966684319268322361985415825111482262652319203768;
    uint256 constant IC9y = 9116810300937907234990381760423394477039925288209482383018730294274888818382;
    
    uint256 constant IC10x = 14272685270020787576997839823780314306413577388091558404678398540039389174677;
    uint256 constant IC10y = 7721535334307609150009510548526269529568029752272759547731845269434638845476;
    
    uint256 constant IC11x = 11569796245181049788061511619580613598782518057612445569027600964906254760094;
    uint256 constant IC11y = 14273760482099678237312610169472073124155288866431386104526639171778843602658;
    
    uint256 constant IC12x = 2589616618101974344559096582351385196445979840433624152586985567343809669119;
    uint256 constant IC12y = 14819396915049833124175814891251865259167017874881103312596702340977417743485;
    
    uint256 constant IC13x = 10850734909704138080843476114187427069049096561130000092459985089608529245776;
    uint256 constant IC13y = 17350186499018137161676510036284057467188811963582289325094513765940831874977;
    
    uint256 constant IC14x = 4928967366305357411943029201742217480627075982524123577317927756354904363726;
    uint256 constant IC14y = 12755151178888604714381415789076276394897179716310213653231084850029743667563;
    
    uint256 constant IC15x = 7780132690463761125833874542763927084919991404917670269975896605580608964456;
    uint256 constant IC15y = 8393307398388178938407890154674773223172075469840405161793999663195594706928;
    
    uint256 constant IC16x = 10226366561378081346248034961576108109356718666206645330970250823636879628960;
    uint256 constant IC16y = 15296444744758292085963412135833440605550898470626109425776562144958731786942;
    
    uint256 constant IC17x = 16976425816339535784496396718168322244276661475223757180594262949441637328963;
    uint256 constant IC17y = 3385572948266381967419293591707439831048546576923546865661131245728934848802;
    
    uint256 constant IC18x = 15920417441296196141306023559303407440868617320193423234733787016492167560649;
    uint256 constant IC18y = 505934164027838122659984799145990336394335266984302577536430598488000914675;
    
    uint256 constant IC19x = 17722146236531663030277850255240659113402317069803719389630322580859791964881;
    uint256 constant IC19y = 436116422190561680754228763013993524861023782944193191350085396577822072364;
    
    uint256 constant IC20x = 15763584858445225950126519294853556138445395945298751653330046580914583271549;
    uint256 constant IC20y = 4952716141642070319856679878393244727295873808712852639891944671486517310233;
    
    uint256 constant IC21x = 11662410598418338353038209196753413558799889621622942247121057083774731110577;
    uint256 constant IC21y = 3020964096157853897102168438518667681601697553996812287419768486238769325841;
    
    uint256 constant IC22x = 11611186456865972472891382911299005402068732920641842365848254983135623482329;
    uint256 constant IC22y = 16462088666622034561046724774553022829606545655865462303730322683566350052879;
    
    uint256 constant IC23x = 5889264122607600132896708797028023215196282516333388853933527618309288489586;
    uint256 constant IC23y = 11893080409462869576449267066536433745901302113219158735633222518935735070656;
    
    uint256 constant IC24x = 5734644527039239544659683836741618602981449284753969889962362090445432978282;
    uint256 constant IC24y = 2007683274325763819148218831160468326527018346087243051146073892173493732183;
    
    uint256 constant IC25x = 8054041129641310302752370831070094246629646650590119960058629184589761905490;
    uint256 constant IC25y = 12147042423885257148734023078247051233237387443237265478464550753308419608325;
    
    uint256 constant IC26x = 8846476925461679372851582210414661168160623883480552416731031123817813307658;
    uint256 constant IC26y = 17315422880871580908065233211445774039986256672112369247009216870462720440630;
    
    uint256 constant IC27x = 5365900896131863017441112884750915392216218625128692888673254071802183134261;
    uint256 constant IC27y = 6935129134840181277202968031093246891339288798060271971797841588632081894259;
    
    uint256 constant IC28x = 10327990054818662439770929671450438651152364268435032344637188825453509017673;
    uint256 constant IC28y = 5975871688617514573387108568099275652312438408917330637356114261611240112443;
    
 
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
