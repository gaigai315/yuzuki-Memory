import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function loadGraph() {
    const context = vm.createContext({ window: {} });
    for (const module of ['character-name-matcher', 'character-graph']) {
        vm.runInContext(fs.readFileSync(new URL(`../config/${module}.js`, import.meta.url), 'utf8'), context);
    }
    return context.window.YuzukiMemory.CharacterGraph;
}

const graph = loadGraph();

test('relationship categories cover common family, work and intimate titles', () => {
    const cases = {
        family: [
            '父母', '子女', '兄妹', '弟弟', '妹妹', '母亲', '父亲', '晚辈', '长孙', '孙媳',
            '老爸', '老妈', '儿子', '女儿', '长子', '继女', '养子', '义父', '干妈', '同父异母',
            '祖父', '曾祖母', '外孙女', '玄孙', '外公', '姥姥', '长辈', '表姐', '堂弟',
            '岳父', '婆婆', '姐夫', '妹夫', '儿媳', '儿媳妇', '女婿', '侄子', '外甥女', '亲家', '姻亲',
            '父', '母', '兄', '妹', '子', '女',
        ],
        social: [
            '上司', '下属', '同事', '高层', '领导', '上级', '下级', '部下', '部属', '主管',
            '直属领导', '公司高层', '老板', '董事', '合伙人', '合作伙伴', '盟友', '同僚',
            '秘书', '助理', '雇主', '员工', '客户', '顾问', '亲信', '心腹', '发小', '朋友',
            '师父', '师母', '师祖', '徒弟', '徒孙', '弟子', '师兄', '师妹', '师兄弟', '师姐妹',
            '师兄妹', '师姐弟', '导师', '学长', '夫子', '大夫', '敬爱的领导', '合作对象',
        ],
        intimate: [
            '恋人', '情人', '初恋', '前夫', '前妻', '丈夫', '妻子', '夫妻', '夫人', '情侣',
            '未婚夫', '未婚妻', '老公', '老婆', '配偶', '伴侣', '爱人', '前任', '暗恋对象',
            '暧昧对象', '情夫', '情妇', '心上人', '意中人', '恋人兼同事', '师生恋', '媳妇',
        ],
        hostile: ['宿敌', '仇人', '竞争对手', '敌对势力', '嫌疑人'],
        other: ['', '路人', '点头之交', '尚未明确'],
    };
    for (const [category, relations] of Object.entries(cases)) {
        for (const relation of relations) assert.equal(graph.classifyRelationship(relation), category, relation);
    }
    assert.equal(graph.classifyRelationship(null), 'other');
    assert.equal(graph.classifyRelationship('师父兼养父'), 'family');
    assert.equal(graph.classifyRelationship('徒弟／亲生女儿'), 'family');
});

function createState(firstRelation, secondRelation, reverse = false) {
    const records = [
        { id: 'a', values: { '角色名': '角色甲|阿甲', '人际关系': `角色乙：〔${firstRelation}〕 · 〔信任〕` } },
        { id: 'b', values: { '角色名': '角色乙', '人际关系': `阿甲：〔${secondRelation}〕 · 〔尊重〕` } },
    ];
    return {
        tables: [{ id: 'character_profile', columns: ['角色名', '人际关系'] }],
        records: { character_profile: reverse ? records.reverse() : records },
    };
}

test('merged edge and detail categories are consistent regardless of record order', () => {
    for (const [first, second, expected] of [
        ['点头之交', '领导', 'social'],
        ['高层', '下属', 'social'],
        ['长孙', '祖母', 'family'],
        ['同事', '初恋', 'intimate'],
        ['同事', '宿敌', 'hostile'],
    ]) {
        for (const reverse of [false, true]) {
            const state = createState(first, second, reverse);
            const original = JSON.stringify(state);
            const model = graph.buildGraph(state, { centerId: 'a', mode: 'all' });
            assert.equal(model.nodes.length, 2);
            assert.equal(model.edges.length, 1);
            const edge = model.edges[0];
            assert.equal(edge.category, expected, `${first}/${second}, reverse=${reverse}`);
            assert.ok(edge.relations.includes(first));
            assert.ok(edge.relations.includes(second));
            assert.equal(edge.directions.length, 2);
            for (const character of model.characters) {
                assert.equal(character.relationships[0].category, expected);
            }
            assert.equal(JSON.stringify(state), original);
        }
    }
});

test('legend filters canvas links while preserving all relationships in the details panel', () => {
    const state = createState('同事', '宿敌');
    for (const mode of ['first', 'all']) {
        const build = (category) => graph.buildGraph(state, { centerId: 'a', mode, category });
        const social = build('social');
        assert.equal(social.edges[0].category, 'social');
        assert.equal(social.edges[0].relations.join(), '同事');
        const complete = build('').centerDetails.relationships;
        assert.equal(complete.length, 1);
        assert.deepEqual(social.centerDetails.relationships, complete);
        const empty = build('family');
        assert.equal(empty.nodes.length, 1);
        assert.equal(empty.nodes[0].id, 'a');
        assert.equal(empty.edges.length, 0);
        assert.deepEqual(empty.centerDetails.relationships, complete);
        assert.equal(build('hostile').edges[0].relations.join(), '宿敌');
        assert.equal(build('').edges[0].directions.length, 2);
    }
});

test('classification preserves parsed relation and emotion text', () => {
    const relationship = graph.parseRelationships('角色乙：〔晚辈〕 · 〔疼爱〕')[0];
    assert.equal(relationship.relation, '晚辈');
    assert.equal(relationship.emotion, '疼爱');
    const state = createState('同事', '高层');
    state.records.character_profile[0].values['人际关系'] = '角色乙：〔同事〕 · 〔爱慕〕';
    const model = graph.buildGraph(state, { centerId: 'a' });
    assert.equal(model.edges[0].category, 'social');
    assert.ok(model.edges[0].emotions.includes('爱慕'));
});
