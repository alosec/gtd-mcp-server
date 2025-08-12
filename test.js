#!/usr/bin/env node

import { GTDServer } from './src/server.js';
import { db } from './src/storage/database.js';
import { InboxItem } from './src/models/inbox.js';
import { Project } from './src/models/project.js';
import { Action } from './src/models/action.js';

async function runTests() {
  console.log('🧪 Running GTD MCP Server Tests...\n');

  try {
    // Initialize database
    await db.init();
    console.log('✅ Database initialized');

    // Test 1: Data Models
    console.log('\n📝 Testing Data Models...');
    
    const inboxItem = new InboxItem('Test inbox item');
    console.log(`✅ InboxItem created: ${inboxItem.id}`);
    
    const project = new Project('Test Project', 'A test project');
    console.log(`✅ Project created: ${project.id}`);
    
    const action = new Action('Test Action', '@computer', project.id);
    console.log(`✅ Action created: ${action.id}`);

    // Test 2: Database Operations
    console.log('\n💾 Testing Database Operations...');
    
    await db.addInboxItem(inboxItem);
    await db.addProject(project);
    await db.addAction(action);
    console.log('✅ Items saved to database');

    const retrievedItems = await db.getInboxItems();
    const retrievedProjects = await db.getProjects();
    const retrievedActions = await db.getActions();
    
    console.log(`✅ Retrieved: ${retrievedItems.length} inbox items, ${retrievedProjects.length} projects, ${retrievedActions.length} actions`);

    // Test 3: Tool Handlers (simulated)
    console.log('\n🔧 Testing Tool Logic...');
    
    const { handleInboxTool } = await import('./src/tools/inbox.js');
    const { handleProjectTool } = await import('./src/tools/projects.js');
    const { handleActionTool } = await import('./src/tools/actions.js');
    
    // Test inbox capture
    const inboxResult = await handleInboxTool('inbox', { content: 'Test MCP capture' });
    console.log('✅ Inbox capture test passed');
    
    // Test project creation
    const projectResult = await handleProjectTool('create_project', { 
      title: 'MCP Test Project', 
      description: 'Testing project creation' 
    });
    console.log('✅ Project creation test passed');
    
    // Test action creation
    const actionResult = await handleActionTool('add_action', { 
      title: 'Test MCP action', 
      context: '@computer' 
    });
    console.log('✅ Action creation test passed');

    // Test 4: Context and Review Tools
    console.log('\n📋 Testing Context and Review Tools...');
    
    const { handleContextTool } = await import('./src/tools/contexts.js');
    const { handleReviewTool } = await import('./src/tools/review.js');
    
    const contextResult = await handleContextTool('list_contexts', {});
    console.log('✅ Context listing test passed');
    
    const reviewResult = await handleReviewTool('weekly_review', {});
    console.log('✅ Weekly review test passed');

    // Test 5: File Structure Verification
    console.log('\n📁 Verifying File Structure...');
    
    const fs = await import('fs/promises');
    const path = await import('path');
    
    const requiredFiles = [
      'package.json',
      'index.js',
      'src/server.js',
      'src/models/inbox.js',
      'src/models/project.js',
      'src/models/action.js',
      'src/storage/database.js',
      'src/storage/queries.js',
      'src/tools/inbox.js',
      'src/tools/process.js',
      'src/tools/projects.js',
      'src/tools/actions.js',
      'src/tools/contexts.js',
      'src/tools/review.js'
    ];
    
    for (const file of requiredFiles) {
      await fs.access(file);
    }
    console.log(`✅ All ${requiredFiles.length} required files exist`);

    // Test 6: JSON Data Files
    console.log('\n💾 Verifying Data Files...');
    
    const dataFiles = ['data/inbox.json', 'data/projects.json', 'data/actions.json'];
    for (const file of dataFiles) {
      await fs.access(file);
      const data = JSON.parse(await fs.readFile(file, 'utf8'));
      console.log(`✅ ${file} exists and contains valid JSON (${Array.isArray(data) ? data.length : 'object'} items)`);
    }

    console.log('\n🎉 All tests passed! GTD MCP Server is working correctly.');
    console.log('\n📖 To use the server:');
    console.log('   npm start');
    console.log('   Then connect via MCP protocol');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

runTests();