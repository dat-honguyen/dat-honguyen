// Contribution calendar as weeks of { row: weekday, count }.
export const fetchDays = async (user, token) => {
	const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionCount weekday}}}}}}`;
	const res = await fetch('https://api.github.com/graphql', {
		method: 'POST',
		headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'bokeh-banner' },
		body: JSON.stringify({ query, variables: { u: user } })
	});
	const json = await res.json();
	const weeks = json.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
	if (!weeks) throw new Error(`GitHub API error: ${JSON.stringify(json).slice(0, 300)}`);
	return weeks.map((w) => w.contributionDays.map((d) => ({ row: d.weekday, count: d.contributionCount })));
};
