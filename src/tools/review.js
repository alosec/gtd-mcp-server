import { Queries } from '../storage/queries.js';

export const reviewTools = [
  {
    name: 'weekly_review',
    description: 'Generate a comprehensive GTD weekly review summary',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

export async function handleReviewTool(name, args) {
  switch (name) {
    case 'weekly_review':
      return await weeklyReview();
    default:
      throw new Error(`Unknown review tool: ${name}`);
  }
}

async function weeklyReview() {
  // Gather all data
  const [
    unprocessedInbox,
    activeProjects,
    somedayProjects,
    nextActions,
    waitingActions,
    contexts
  ] = await Promise.all([
    Queries.getUnprocessedInboxItems(),
    Queries.getActiveProjects(),
    (async () => {
      const allProjects = await Queries.db?.getProjects() || [];
      return allProjects.filter(p => p.status === 'someday');
    })(),
    Queries.getNextActions(),
    Queries.getWaitingActions(),
    Queries.getAvailableContexts()
  ]);

  // Build review sections
  const sections = [];

  // Inbox Status
  sections.push(`📥 **INBOX STATUS**`);
  if (unprocessedInbox.length === 0) {
    sections.push(`✅ Inbox is clear! All items processed.`);
  } else {
    sections.push(`⚠️  ${unprocessedInbox.length} unprocessed items in inbox`);
    sections.push(`   Action needed: Process these items`);
  }

  // Projects Overview
  sections.push(`\n📁 **PROJECTS OVERVIEW**`);
  sections.push(`🟢 Active Projects: ${activeProjects.length}`);
  sections.push(`🟡 Someday/Maybe: ${somedayProjects.length}`);
  
  if (activeProjects.length === 0) {
    sections.push(`   💡 Consider: Do you need to start new projects?`);
  } else {
    // Show projects without next actions
    const projectsWithoutActions = await Promise.all(
      activeProjects.map(async (project) => {
        const actions = await Queries.getProjectActions(project.id);
        const nextActions = actions.filter(action => action.status === 'next');
        return { project, nextActionCount: nextActions.length };
      })
    );
    
    const stuckProjects = projectsWithoutActions.filter(p => p.nextActionCount === 0);
    if (stuckProjects.length > 0) {
      sections.push(`   ⚠️  ${stuckProjects.length} active projects lack next actions:`);
      stuckProjects.forEach(p => {
        sections.push(`      • ${p.project.title}`);
      });
    }
  }

  // Actions Overview
  sections.push(`\n✅ **ACTIONS OVERVIEW**`);
  sections.push(`▶️  Next Actions: ${nextActions.length}`);
  sections.push(`⏳ Waiting For: ${waitingActions.length}`);

  if (nextActions.length === 0) {
    sections.push(`   💡 Consider: Add next actions to move projects forward`);
  }

  // Actions by Context
  if (contexts.length > 0) {
    sections.push(`\n📋 **ACTIONS BY CONTEXT**`);
    const contextCounts = await Promise.all(
      contexts.map(async (context) => {
        const contextActions = await Queries.getActionsByContext(context);
        return `${context}: ${contextActions.length}`;
      })
    );
    sections.push(contextCounts.join(' | '));
  }

  // Waiting For Review
  if (waitingActions.length > 0) {
    sections.push(`\n⏳ **WAITING FOR REVIEW**`);
    sections.push(`Check these ${waitingActions.length} items:`);
    waitingActions.forEach(action => {
      const age = Math.floor((Date.now() - action.created.getTime()) / (1000 * 60 * 60 * 24));
      sections.push(`   • ${action.title} (${age} days old)`);
    });
  }

  // Review Questions
  sections.push(`\n🔍 **WEEKLY REVIEW QUESTIONS**`);
  sections.push(`1. Are all inbox items processed?`);
  sections.push(`2. Do all active projects have next actions?`);
  sections.push(`3. Are any waiting items ready to become next actions?`);
  sections.push(`4. Should any someday/maybe projects be activated?`);
  sections.push(`5. Are there new projects or commitments to capture?`);

  const summary = sections.join('\n');

  return {
    content: [
      {
        type: 'text',
        text: `🔄 **GTD WEEKLY REVIEW**\n\n${summary}`
      }
    ]
  };
}