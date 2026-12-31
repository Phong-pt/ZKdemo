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

// index: 0 tuổi, 1 quốc tịch, 2 băm tên, 3 CCCD, 4 SĐT.
template Condition() {
    signal input attrs[5];
    signal input index;
    signal input op;
    signal input value;

    signal attr <== QuinSelector(5)(attrs, index);
    component bits = Num2Bits(248);
    bits.in <== value;

    // RareSkills: tính các chỉ báo rồi bắt buộc kết quả được chọn bằng 1.
    signal eq <== IsEqual()([attr, value]);
    signal lt <== LessThan(248)([attr, value]);
    signal gt <== LessThan(248)([value, attr]);
    // 0 bỏ qua, 1 ==, 2 !=, 3 >=, 4 <=, 5 >, 6 <
    signal ok <== QuinSelector(7)([1, eq, 1-eq, 1-lt, 1-gt, gt, lt], op);
    ok === 1;

    // Chỉ tuổi có thứ tự. Các thuộc tính khác chỉ so sánh bằng hoặc khác.
    signal ordered <== GreaterEqThan(3)([op, 3]);
    index * ordered === 0;
}
