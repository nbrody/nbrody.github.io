/**
 * Tree looks for an early-autumn afternoon. The species list is shared by all cities; slots without a Montréal
 * tree are reused (devTools/geodata/cities/montreal.py assigns them): jacaranda = sugar maple in fall color,
 * olive = red maple in fall color, eucalyptus = ash and elm turning gold, sycamore = honey locust.
 */
export default {
    broadleaf:  { leaf: '#6b8240', dark: '#43592b', crown: [.26, .7] },
    maple:      { leaf: '#5d7f39', dark: '#38552a', crown: [.24, .76] },
    oak:        { leaf: '#6d7538', dark: '#434f26', bark: '#5d5347', crown: [.22, .88] },
    sycamore:   { habit: 'open', leaf: '#9aa24a', dark: '#6b7a34', bark: '#54483d', shape: 'small', cards: 190, crown: [.24, .8] },
    eucalyptus: { habit: 'open', leaf: '#c0a03c', dark: '#8b7a30', bark: '#6a6156', shape: 'leaf', cards: 190, crown: [.26, .66] },
    jacaranda:  { habit: 'round', leaf: '#cb7430', dark: '#8f5526', bark: '#645a50', shape: 'leaf', cards: 205, crown: [.24, .74] },
    olive:      { habit: 'round', leaf: '#a8402c', dark: '#6f2f24', bark: '#6d655c', shape: 'leaf', cards: 195, crown: [.24, .7] },
    birch:      { leaf: '#a9ab4c', dark: '#76863a' },
    willow:     { leaf: '#8c9a4a', dark: '#64763a' }
};
