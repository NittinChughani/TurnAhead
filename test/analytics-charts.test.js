import test from 'node:test';
import assert from 'node:assert/strict';
import {chartScale,lineSegments} from '../public/analytics-charts.js';
test('chart scale uses measured finite values and never zero domain',()=>{assert.equal(chartScale([null,NaN,0]),1);assert.equal(chartScale([12,31]),40);assert.equal(chartScale([3.8],5),5);});
test('line segments retain actual zeroes, split at missing values',()=>{assert.deepEqual(lineSegments([0,1,null,3,undefined,0,2]),[[0,1],[3],[5,6]]);assert.deepEqual(lineSegments([null,NaN]),[]);});
