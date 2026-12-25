#!/usr/bin/perl
# Draws the game's own pixel font, Plains Pixel, from the bitmaps below.
#   perl design/plains-pixel.pl     (run from hvl-engine)
# writes assets/fonts/plains-pixel.ttf and plains-pixel-bold.ttf.
#
# Each line is: character (or U+hex), width in pixels, then one number per row
# from the top of a capital. A row's bits are its pixels, leftmost highest.
# Row 7 is the last above the baseline; rows 8 and 9 hang below it. Bold is the
# same drawing with every pixel widened one to the right, so both weights match.
use strict;use warnings;use utf8;
my $PX=100;                      # one pixel in font units; ten pixels to the em
my @glyphs;
while(<DATA>){
    next if /^\s*$/||/^##/;
    my ($char,$width,@rows)=split;
    my $code=$char=~/^U\+([0-9A-F]+)$/?hex $1:ord $char;
    push @glyphs,{code=>$code,width=>$width,rows=>\@rows};
}
@glyphs=sort {$a->{code}<=>$b->{code}} @glyphs;

# The outline of a set of pixels as closed contours, clockwise round the ink.
sub outline{
    my ($cells)=@_;my %next;
    for my $key(keys %$cells){
        my ($x,$y)=split /,/,$key;
        my $edge=sub{push @{$next{"$_[0],$_[1]"}},"$_[2],$_[3]"};
        $edge->($x,$y+1,$x+1,$y+1) unless $cells->{$x.','.($y+1)};
        $edge->($x+1,$y+1,$x+1,$y) unless $cells->{($x+1).','.$y};
        $edge->($x+1,$y,$x,$y) unless $cells->{$x.','.($y-1)};
        $edge->($x,$y,$x,$y+1) unless $cells->{($x-1).','.$y};
    }
    my @contours;
    while(my ($start)=sort keys %next){
        my ($at,@points)=($start);
        do{
            push @points,[split /,/,$at];
            my $to=shift @{$next{$at}};delete $next{$at} unless @{$next{$at}};$at=$to;
        }while($at ne $start);
        # Keep only the corners.
        my @corners;
        for my $i(0..$#points){
            my ($p,$q,$r)=@points[$i-1,$i,($i+1)%@points];
            push @corners,$q unless ($q->[0]-$p->[0])*($r->[1]-$q->[1])==($q->[1]-$p->[1])*($r->[0]-$q->[0]);
        }
        push @contours,\@corners;
    }
    return @contours;
}
my $signed=sub{pack 'n',$_[0]&0xffff};
sub glyphData{
    my ($glyph,$bold)=@_;my %cells;
    my $rows=$glyph->{rows};
    for my $row(0..$#$rows)
        {for my $x(0..$glyph->{width}-1){
            next unless $rows->[$row]>>($glyph->{width}-1-$x)&1;
            $cells{$x.','.(6-$row)}=1;$cells{($x+1).','.(6-$row)}=1 if $bold;
        }}
    my $advance=($glyph->{width}+1+($bold?1:0))*$PX;
    return ('',$advance,0,0,0,0,0) unless %cells;
    my @contours=outline(\%cells);
    my (@ends,@points);
    for(@contours){push @points,@$_;push @ends,$#points;}
    my @x=sort {$a<=>$b} map{$_->[0]*$PX}@points;my @y=sort {$a<=>$b} map{$_->[1]*$PX}@points;
    my $data=join '',map{$signed->($_)} scalar(@contours),$x[0],$y[0],$x[-1],$y[-1];
    $data.=pack('n*',@ends).pack('n',0).chr(1)x@points;
    for my $axis(0,1){my $last=0;for(@points){my $v=$_->[$axis]*$PX;$data.=$signed->($v-$last);$last=$v;}}
    $data.="\0" while length($data)%4;
    return ($data,$advance,$x[0],$y[0],$x[-1],$y[-1],scalar(@points),scalar(@contours));
}
sub checksum{my $data=shift;$data.="\0" while length($data)%4;my $sum=0;$sum=($sum+$_)&0xffffffff for unpack 'N*',$data;return $sum;}

for my $bold(0,1){
    my @all=({code=>0,width=>5,rows=>[31,17,17,17,17,17,31]},@glyphs);
    my ($glyf,$loca,$hmtx,$widest,$right,$maxPoints,$maxContours)=('','','',0,0,0,0);
    for my $glyph(@all){
        my ($data,$advance,$x0,$y0,$x1,$y1,$points,$contours)=glyphData($glyph,$bold);
        $loca.=pack 'N',length $glyf;$glyf.=$data;
        $hmtx.=pack('n',$advance).$signed->($x0);
        $widest=$advance if $advance>$widest;$right=$x1 if $x1>$right;
        $maxPoints=$points if $points>$maxPoints;$maxContours=$contours if ($contours//0)>$maxContours;
    }
    $loca.=pack 'N',length $glyf;
    my $count=@all;
    # Character map: one segment per run of neighbouring codes.
    my @segments;
    for my $i(1..$#all){
        my $code=$all[$i]{code};
        if(@segments&&$segments[-1][1]==$code-1){$segments[-1][1]=$code;}else{push @segments,[$code,$code,$i];}
    }
    push @segments,[0xffff,0xffff,0];
    my $n=@segments;my $power=1;my $log=0;while($power*2<=$n){$power*=2;$log++;}
    my $map=pack('n*',map{$_->[1]}@segments).pack('n',0).pack('n*',map{$_->[0]}@segments).
        join('',map{$signed->($_->[0]==0xffff?1:$_->[2]-$_->[0])}@segments).pack('n*',(0)x$n);
    $map=pack('n7',4,14+length $map,0,$n*2,$power*2,$log,$n*2-$power*2).$map;
    my $cmap=pack('nn nnN',0,1,3,1,12).$map;
    my ($family,$style)=('Plains Pixel',$bold?'Bold':'Regular');
    my @names=([1,$family],[2,$style],[3,"$family $style 1"],[4,"$family $style"],[5,'Version 1.0'],[6,'PlainsPixel-'.$style]);
    my ($records,$strings)=('','');
    for(@names){my $text=join '',map{pack 'n',ord}split //,$_->[1];
        $records.=pack 'n6',3,1,0x409,$_->[0],length $text,length $strings;$strings.=$text;}
    my %table=(
        head=>pack('N4',0x10000,0x10000,0,0x5F0F3CF5).pack('nn',3,1000).("\0"x16).join('',map{$signed->($_)}0,-200,$right,700).
            pack('nn',$bold?1:0,8).$signed->(2).pack('nn',1,0),
        hhea=>pack('N',0x10000).join('',map{$signed->($_)}800,-200,0,$widest,0,0,$right,1,0,0,0,0,0,0,0).pack('n',$count),
        maxp=>pack('N',0x10000).pack('n*',$count,$maxPoints,$maxContours,0,0,1,0,0,0,0,0,0,0,0),
        'OS/2'=>pack('n',3).$signed->($widest/2).pack('nnn',$bold?700:400,5,0).join('',map{$signed->($_)}600,600,0,100,600,600,0,400,100,300,0).
            ("\0"x10).pack('N4',1,0,0,0).'HVL '.pack('nnn',$bold?0x20:0x40,32,0xfffd).join('',map{$signed->($_)}800,-200,0).pack('nn',800,200).
            pack('NN',1,0).join('',map{$signed->($_)}500,700).pack('nnn',0,32,1),
        hmtx=>$hmtx,cmap=>$cmap,loca=>$loca,glyf=>$glyf,
        name=>pack('nnn',0,scalar @names,6+12*@names).$records.$strings,
        post=>pack('N',0x30000).pack('N',0).$signed->(-100).$signed->(100).pack('N5',0,0,0,0,0),
    );
    my @tags=sort keys %table;my $offset=12+16*@tags;my ($directory,$body)=('','');
    for my $tag(@tags){
        my $data=$table{$tag};
        $directory.=$tag.pack 'N3',checksum($data),$offset+length $body,length $data;
        $data.="\0" while length($data)%4;$body.=$data;
    }
    my $font=pack('Nnnnn',0x10000,scalar @tags,128,3,16*@tags-128).$directory.$body;
    my $adjust=(0xB1B0AFBA-checksum($font))&0xffffffff;
    substr($font,index($font,pack 'N',0x5F0F3CF5)-4,4)=pack 'N',$adjust;
    my $file='assets/fonts/plains-pixel'.($bold?'-bold':'').'.ttf';
    open my $out,'>:raw',$file or die "$file: $!";print $out $font;close $out;
    print "$file ",length $font," bytes, $count glyphs\n";
}
__DATA__
## Capitals
A 5 14 17 17 31 17 17 17
B 5 30 17 17 30 17 17 30
C 5 14 17 16 16 16 17 14
D 5 30 17 17 17 17 17 30
E 5 31 16 16 30 16 16 31
F 5 31 16 16 30 16 16 16
G 5 15 16 16 19 17 17 15
H 5 17 17 17 31 17 17 17
I 3 7 2 2 2 2 2 7
J 5 1 1 1 1 1 17 14
K 5 17 18 20 24 20 18 17
L 5 16 16 16 16 16 16 31
M 7 65 99 85 73 65 65 65
N 6 33 49 41 37 35 33 33
O 5 14 17 17 17 17 17 14
P 5 30 17 17 30 16 16 16
Q 5 14 17 17 17 17 18 13
R 5 30 17 17 30 20 18 17
S 5 15 16 16 14 1 1 30
T 5 31 4 4 4 4 4 4
U 5 17 17 17 17 17 17 14
V 5 17 17 17 17 10 14 4
W 7 65 65 65 73 85 99 65
X 5 17 17 10 4 10 17 17
Y 5 17 17 10 4 4 4 4
Z 5 31 1 2 4 8 16 31
## Small letters
a 5 0 0 14 1 15 17 15
b 5 16 16 30 17 17 17 30
c 5 0 0 14 17 16 17 14
d 5 1 1 15 17 17 17 15
e 5 0 0 14 17 31 16 14
f 4 3 4 14 4 4 4 4
g 5 0 0 15 17 17 17 15 1 14
h 5 16 16 30 17 17 17 17
i 1 1 0 1 1 1 1 1
j 3 1 0 1 1 1 1 1 5 2
k 5 16 16 18 20 24 20 18
l 2 2 2 2 2 2 2 1
m 7 0 0 118 73 73 73 73
n 5 0 0 30 17 17 17 17
o 5 0 0 14 17 17 17 14
p 5 0 0 30 17 17 17 30 16 16
q 5 0 0 15 17 17 17 15 1 1
r 4 0 0 11 12 8 8 8
s 5 0 0 15 16 14 1 30
t 4 4 4 14 4 4 4 3
u 5 0 0 17 17 17 17 15
v 5 0 0 17 17 17 10 4
w 7 0 0 65 73 73 73 54
x 5 0 0 17 10 4 10 17
y 5 0 0 17 17 17 17 15 1 14
z 5 0 0 31 2 4 8 31
## Digits
0 5 14 17 17 17 17 17 14
1 5 4 12 4 4 4 4 14
2 5 14 17 1 6 8 16 31
3 5 30 1 1 14 1 1 30
4 5 2 6 10 18 31 2 2
5 5 31 16 30 1 1 17 14
6 5 14 16 16 30 17 17 14
7 5 31 1 2 4 8 8 8
8 5 14 17 17 14 17 17 14
9 5 14 17 17 15 1 1 14
## Punctuation
U+0020 3
U+00A0 3
! 1 1 1 1 1 1 0 1
" 3 5 5
U+0023 5 10 10 31 10 31 10 10
$ 5 4 15 20 14 5 30 4
% 5 25 25 2 4 8 19 19
& 5 12 18 20 8 21 18 13
' 1 1 1
( 2 1 2 2 2 2 2 1
) 2 2 1 1 1 1 1 2
* 5 0 4 21 14 21 4
+ 5 0 4 4 31 4 4
, 2 0 0 0 0 0 1 1 2
- 4 0 0 0 15
. 1 0 0 0 0 0 0 1
/ 5 1 1 2 4 8 16 16
: 1 0 0 1 0 0 0 1
; 2 0 0 1 0 0 1 1 2
< 4 1 2 4 8 4 2 1
= 4 0 0 15 0 15
> 4 8 4 2 1 2 4 8
? 5 14 17 1 2 4 0 4
@ 5 14 17 23 21 23 16 14
[ 2 3 2 2 2 2 2 3
\ 5 16 16 8 4 2 1 1
] 2 3 1 1 1 1 1 3
^ 5 4 10 17
_ 5 0 0 0 0 0 0 0 31
` 2 2 1
{ 3 1 2 2 4 2 2 1
| 1 1 1 1 1 1 1 1 1
} 3 4 2 2 1 2 2 4
~ 5 0 0 8 21 2
U+00B7 1 0 0 0 1
U+00D7 5 0 0 17 10 4 10 17
U+2013 5 0 0 0 31
U+2014 7 0 0 0 127
U+2018 2 1 2 2
U+2019 2 1 1 2
U+201C 5 9 18 18
U+201D 5 9 9 18
U+2026 5 0 0 0 0 0 0 21
U+2039 3 0 0 1 2 4 2 1
U+203A 3 0 0 4 2 1 2 4
## Arrows and marks
U+2190 7 0 16 48 127 48 16
U+2191 7 8 28 62 8 8 8 8
U+2192 7 0 4 6 127 6 4
U+2193 7 8 8 8 8 62 28 8
U+2196 6 0 60 48 40 36 2 1
U+2197 6 0 15 3 5 9 16 32
U+2198 6 0 32 16 9 5 3 15
U+2199 6 0 1 2 36 40 48 60
U+221E 7 0 0 54 73 73 54
U+25B2 7 0 8 28 62 127
U+25B6 5 16 24 28 30 28 24 16
U+25BC 7 0 127 62 28 8
U+25C0 5 1 3 7 15 7 3 1
U+25CF 5 0 14 31 31 31 14
U+2605 7 8 28 127 62 28 54 34
U+2713 7 0 1 2 68 40 16
