import { describe, expect, it } from 'vitest'
import { feedbackName, parseBooleanFeedback, matchesFeedback } from './moduleFeedback'
const binding = {hostId:'host',connectionId:'internal',definitionId:'variable_value',options:{variable:'custom:test',op:'eq',value:'on'}}
describe('native feedback', () => {
  it('distinguishes false from missing and unsupported values', () => {
    expect(parseBooleanFeedback('true')).toBe(true)
    expect(parseBooleanFeedback('false')).toBe(false)
    expect(parseBooleanFeedback('')).toBeNull()
    expect(parseBooleanFeedback('1')).toBeNull()
  })
  it('uses stable names and refuses modified managed feedback', () => {
    expect(feedbackName(binding)).toBe(feedbackName({...binding,options:{value:'on',op:'eq',variable:'custom:test'}}))
    const config = {type:'expression-variable',options:{variableName:feedbackName(binding),description:'WebPanel managed feedback; do not edit'},localVariables:[],entity:{id:'a',type:'feedback',connectionId:'internal',definitionId:'variable_value',options:Object.fromEntries(Object.entries(binding.options).map(([k,value])=>[k,{isExpression:false,value}]))}}
    expect(matchesFeedback(config,binding)).toBe(true)
    expect(matchesFeedback({...config,entity:{...config.entity,disabled:true}},binding)).toBe(false)
    expect(matchesFeedback({...config,options:{...config.options,description:'edited'}},binding)).toBe(false)
  })
})
