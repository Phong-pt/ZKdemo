pragma circom 2.1.6;

include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";

// out = in[index]  (RareSkills: quin-selector)
template QuinSelector(n) {
    signal input in[n];
    signal input index;
    signal output out;

    component eq[n];
    signal picked[n];
    var found = 0;
    var sum = 0;
    for (var i = 0; i < n; i++) {
        eq[i] = IsEqual();
        eq[i].in <== [index, i];
        picked[i] <== eq[i].out * in[i];
        found += eq[i].out;
        sum += picked[i];
    }
    found === 1;   // index phải nằm trong 0..n-1
    out <== sum;
}

// Một điều kiện: attrs[index] <op> value
// op: 0 = bỏ qua, 1 = ==, 2 = !=, 3 = >=, 4 = <=
template Condition(nAttrs) {
    signal input attrs[nAttrs];
    signal input index;
    signal input op;
    signal input value;

    component sel = QuinSelector(nAttrs);
    sel.in <== attrs;
    sel.index <== index;
    signal attr <== sel.out;

    component valueBits = Num2Bits(32);
    valueBits.in <== value;

    // attr = 0 nghĩa là "không có": điều kiện đang bật thì không được dùng
    signal isOff <== IsZero()(op);
    signal isMissing <== IsZero()(attr);
    (1 - isOff) * isMissing === 0;

    // Tính sẵn kết quả của mọi phép so sánh
    signal eq <== IsEqual()([attr, value]);
    signal ge <== GreaterEqThan(32)([attr, value]);
    signal le <== LessEqThan(32)([attr, value]);
    var results[5] = [1, eq, 1 - eq, ge, le];

    // Ép kết quả của phép được chọn bằng 1  (RareSkills: indicate-then-constrain)
    component isOp = QuinSelector(5);
    for (var k = 0; k < 5; k++) {
        isOp.in[k] <== results[k];
    }
    isOp.index <== op;
    isOp.out === 1;
}
